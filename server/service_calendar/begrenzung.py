"""Zähler je Absender in der Datenbank, für Anmeldesperre und Terminanfragen.

Die Zählung liegt in der Datenbank, nicht im Arbeitsspeicher: so gilt eine Grenze
für alle Server-Prozesse gemeinsam und übersteht einen Neustart. Gespeichert werden
nur HMACs mit dem SECRET_KEY: Ohne ihn lässt sich keine IP-Adresse und kein Name
zurückrechnen, auch nicht durch Ausprobieren aller IPv4-Adressen.
"""

from ipaddress import IPv6Address, ip_address, ip_network

from django.db.models import F
from django.utils import timezone
from django.utils.crypto import salted_hmac

# Über diese Netze spricht der Fly-Proxy mit der App.
FLY_PROXY_NETZE = tuple(map(ip_network, ("10.0.0.0/8", "172.16.0.0/12", "fdaa::/16", "127.0.0.0/8", "::1/128")))


def absender(request):
    """IP-Adresse des Besuchers. Den Kopf von Fly vertrauen wir nur, wenn die Anfrage
    vom internen Fly-Proxy kommt; direkt erreichbar ist die App ohnehin nicht."""
    try:
        peer = ip_address(request.META.get("REMOTE_ADDR", ""))
    except ValueError:
        return "unbekannt"
    if any(peer.version == netz.version and peer in netz for netz in FLY_PROXY_NETZE):
        try:
            return str(ip_address(request.META.get("HTTP_FLY_CLIENT_IP", "").strip()))
        except ValueError:
            pass
    return str(peer)


def adressgruppe(request):
    """Wie absender(), bei IPv6 aber das /64-Netz: ein Anschluss bekommt meist ein ganzes
    /64-Netz, ein Angreifer könnte sonst für jeden Versuch eine neue Adresse nehmen."""
    adresse = absender(request)
    try:
        wert = ip_address(adresse)
    except ValueError:
        return adresse
    if isinstance(wert, IPv6Address):
        return str(ip_network(f"{wert}/64", strict=False))
    return adresse


def schluessel(*teile):
    return salted_hmac("service_calendar.begrenzung", "|".join(teile), algorithm="sha256").hexdigest()


def erreicht(wert, grenze):
    """True, wenn der Zähler noch läuft und die Grenze erreicht hat."""
    from .models import Versuchszaehler
    return Versuchszaehler.objects.filter(schluessel=wert, ablauf__gt=timezone.now(), anzahl__gte=grenze).exists()


def zaehlen(wert, fenster, grenze=None):
    """Zählt einen Versuch. Mit Grenze: False und keine Zählung, wenn sie schon erreicht ist."""
    from .models import Versuchszaehler
    jetzt = timezone.now()
    # Abgelaufene Einträge verschwinden bei jeder Zählung, die Tabelle bleibt klein.
    Versuchszaehler.objects.filter(ablauf__lte=jetzt).delete()
    Versuchszaehler.objects.get_or_create(schluessel=wert, defaults={"ablauf": jetzt + fenster})
    eintraege = Versuchszaehler.objects.filter(schluessel=wert)
    if grenze is not None:
        eintraege = eintraege.filter(anzahl__lt=grenze)
    # Hochzählen in der Datenbank: richtig auch bei gleichzeitigen Anfragen mehrerer Prozesse.
    return eintraege.update(anzahl=F("anzahl") + 1) == 1


def loeschen(wert):
    from .models import Versuchszaehler
    Versuchszaehler.objects.filter(schluessel=wert).delete()


# --- Bekannte Geräte -------------------------------------------------------------------
# Nach einer vollständigen Anmeldung bekommt das Gerät ein signiertes Cookie. Von dort
# gilt nur ein eigener Zähler: Sperren für das ganze Konto oder die Adresse, die ein
# Fremder auslösen kann, sperren den Inhaber auf seinem bekannten Gerät nicht aus.

GERAET_COOKIE = "anmeldegeraet"
GERAET_SALZ = "service_calendar.anmeldegeraet"
GERAET_DAUER = 180 * 24 * 3600


def _passwortmerkmal(benutzer):
    """Ändert sich mit dem Passwort; so verlieren alle bekannten Geräte nach einem Wechsel ihr Vertrauen."""
    return salted_hmac(GERAET_SALZ, benutzer.password).hexdigest()[:16]


def bekanntes_geraet(request, benutzer):
    """Kennung des bekannten Geräts, wenn das Cookie für genau dieses Konto gilt, sonst None."""
    from django.core import signing
    if benutzer is None or request is None:
        return None
    try:
        daten = signing.loads(request.COOKIES.get(GERAET_COOKIE, ""), salt=GERAET_SALZ, max_age=GERAET_DAUER)
    except signing.BadSignature:
        return None
    if not isinstance(daten, dict) or daten.get("k") != benutzer.pk or daten.get("p") != _passwortmerkmal(benutzer):
        return None
    kennung = daten.get("n")
    return kennung if isinstance(kennung, str) and kennung else None


def geraet_merken(response, request, benutzer):
    import secrets
    from django.conf import settings
    from django.core import signing
    wert = signing.dumps({"k": benutzer.pk, "p": _passwortmerkmal(benutzer), "n": secrets.token_urlsafe(16)},
                         salt=GERAET_SALZ)
    response.set_cookie(GERAET_COOKIE, wert, max_age=GERAET_DAUER, httponly=True, samesite="Lax",
                        secure=request.is_secure() or getattr(settings, "SESSION_COOKIE_SECURE", False))
