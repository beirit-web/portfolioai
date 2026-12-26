"""Gemeinsames Anmelde-Budget für alle Wege, auf denen ein Passwort geprüft wird.

Jeder Versuch zählt vor der Prüfung; eine erfolgreiche Anmeldung gibt ihn zurück.
Von unbekannten Geräten aus gelten:
- 5 Versuche je Adresse und Konto in 15 Minuten,
- 20 Versuche je Adresse über alle Konten in 15 Minuten, 100 am Tag,
- 10 Versuche je Konto über alle Adressen in 15 Minuten, 30 am Tag.
Ein bekanntes Gerät (signiertes Cookie nach einer erfolgreichen Anmeldung) hat nur
einen eigenen Zähler mit 10 Versuchen in 15 Minuten. So kann niemand mit verteilten
Adressen Passwörter durchprobieren, den Inhaber auf seinem Gerät aber auch nicht aussperren.
Gespeichert werden nur HMACs mit dem SECRET_KEY, aus denen sich keine Adresse zurückrechnen lässt.
"""

from datetime import timedelta
from ipaddress import IPv6Address, ip_address, ip_network
import secrets

from config.client_ip import client_ip

from django.conf import settings
from django.core import signing
from django.db.models import F
from django.contrib.auth.models import User
from django.db.models import Q
from django.utils import timezone
from django.utils.crypto import salted_hmac

from .models import LoginAttemptBucket

LOGIN_ATTEMPT_LIMIT = 5
LOGIN_ATTEMPT_WINDOW_SECONDS = 15 * 60
DAY_SECONDS = 24 * 3600
# (Art, Grenze, Zeitraum in Sekunden); die erste Zeile ist login_attempt_key.
UNKNOWN_DEVICE_LIMITS = (
    ("peer", 20, LOGIN_ATTEMPT_WINDOW_SECONDS),
    ("peer-day", 100, DAY_SECONDS),
    ("account", 10, LOGIN_ATTEMPT_WINDOW_SECONDS),
    ("account-day", 30, DAY_SECONDS),
)
KNOWN_DEVICE_LIMIT = 10

DEVICE_COOKIE = "anmeldegeraet"
DEVICE_SALT = "pages.login_security.device"
DEVICE_MAX_AGE = 180 * 24 * 3600


def _hash(value):
    return salted_hmac("pages.login_security", value, algorithm="sha256").hexdigest()


def _account(identifier):
    identifier = User.normalize_username(identifier.strip()).casefold()
    user = User.objects.filter(Q(username__iexact=identifier) | Q(email__iexact=identifier)).first()
    return identifier, user


def peer_group(request):
    """Die Absenderadresse; bei IPv6 das /64-Netz, das ein Anschluss üblicherweise ganz bekommt.

    Sonst könnte ein Angreifer für jeden Versuch eine neue Adresse aus seinem Netz nehmen.
    Only explicitly trusted proxy peers may supply a client address (config.client_ip)."""
    peer = client_ip(request)
    try:
        address = ip_address(peer)
    except ValueError:
        return peer
    if isinstance(address, IPv6Address):
        return str(ip_network(f"{address}/64", strict=False))
    return peer


def login_attempt_key(request, identifier):
    peer = peer_group(request)
    identifier, user = _account(identifier)
    account = f"user:{user.pk}" if user else f"name:{identifier}"
    return _hash(f"{peer}|{account}")


# --- Bekannte Geräte -------------------------------------------------------------------

def _password_mark(user):
    """Ändert sich mit dem Passwort: nach einem Wechsel ist kein Gerät mehr bekannt."""
    return salted_hmac(DEVICE_SALT, user.password).hexdigest()[:16]


def known_device(request, user):
    """Kennung des bekannten Geräts, wenn das Cookie für genau dieses Konto gilt."""
    if user is None:
        return None
    try:
        data = signing.loads(request.COOKIES.get(DEVICE_COOKIE, ""), salt=DEVICE_SALT, max_age=DEVICE_MAX_AGE)
    except signing.BadSignature:
        return None
    if not isinstance(data, dict) or data.get("k") != user.pk or data.get("p") != _password_mark(user):
        return None
    device = data.get("n")
    return device if isinstance(device, str) and device else None


def remember_device(response, request, user):
    value = signing.dumps({"k": user.pk, "p": _password_mark(user), "n": secrets.token_urlsafe(16)}, salt=DEVICE_SALT)
    response.set_cookie(DEVICE_COOKIE, value, max_age=DEVICE_MAX_AGE, httponly=True, samesite="Lax",
                        secure=request.is_secure() or getattr(settings, "SESSION_COOKIE_SECURE", False))


# --- Budget ----------------------------------------------------------------------------

def _buckets(request, identifier):
    """Die Zähler für diesen Versuch als (Schlüssel, Grenze, Zeitraum)."""
    name, user = _account(identifier)
    device = known_device(request, user)
    if device is not None:
        return [(_hash(f"device|{device}"), KNOWN_DEVICE_LIMIT, LOGIN_ATTEMPT_WINDOW_SECONDS)]
    peer = peer_group(request)
    account = f"user:{user.pk}" if user else f"name:{name}"
    parts = {"peer": peer, "peer-day": peer, "account": account, "account-day": account}
    return [(login_attempt_key(request, identifier), LOGIN_ATTEMPT_LIMIT, LOGIN_ATTEMPT_WINDOW_SECONDS),
            *((_hash(f"{kind}|{parts[kind]}"), limit, window) for kind, limit, window in UNKNOWN_DEVICE_LIMITS)]


def login_blocked(request, identifier):
    """True, wenn für diesen Versuch eine Grenze erreicht ist; zählt selbst nichts."""
    return any(LoginAttemptBucket.objects.filter(key=key, attempts__gte=limit, expires_at__gt=timezone.now()).exists()
               for key, limit, _window in _buckets(request, identifier))


def consume_login_attempt(request, identifier):
    buckets = _buckets(request, identifier)
    now = timezone.now()
    # Expired rows are removed on authentication traffic, so this table stays bounded.
    LoginAttemptBucket.objects.filter(expires_at__lte=now).delete()
    for key, _limit, window in buckets:
        LoginAttemptBucket.objects.get_or_create(key=key, defaults={"expires_at": now + timedelta(seconds=window)})
    request.login_attempt_buckets = [key for key, _limit, _window in buckets]
    # Ist eine Grenze erreicht, zählt der Versuch nirgends, damit der Rest nicht mitwächst.
    if any(LoginAttemptBucket.objects.filter(key=key, attempts__gte=limit).exists() for key, limit, _window in buckets):
        return False
    # Conditional SQL increment is atomic across processes and concurrent requests.
    allowed = [LoginAttemptBucket.objects.filter(key=key, attempts__lt=limit).update(attempts=F("attempts") + 1)
               for key, limit, _window in buckets]
    return all(allowed)


def clear_login_attempts(request, user=None):
    """Nach Erfolg: Adresse+Konto bzw. das Gerät beginnt neu, die übrigen Zähler bekommen
    den Versuch zurück. Das Gerät gilt danach als bekannt (Cookie in der Middleware)."""
    keys = getattr(request, "login_attempt_buckets", None) or []
    if keys:
        LoginAttemptBucket.objects.filter(key=keys[0]).delete()
        LoginAttemptBucket.objects.filter(key__in=keys[1:], attempts__gt=0).update(attempts=F("attempts") - 1)
        request.login_attempt_buckets = []
    if user is not None or getattr(getattr(request, "user", None), "is_authenticated", False):
        request.login_device_user = user
