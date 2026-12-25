"""Sperre nach zu vielen falschen Passwörtern, für jede Anmeldung im Service-Image.

Das Basis-Image begrenzt Fehlversuche nicht. Diese Sperre steckt im
Passwort-Backend, gilt also für den Admin und jede andere Anmeldung gleich.

Von unbekannten Geräten aus:
- 5 Fehlversuche je IP-Adresse und Benutzername in 15 Minuten,
- 20 Fehlversuche je IP-Adresse über alle Benutzernamen in 15 Minuten, 100 am Tag,
- 10 Fehlversuche je Konto über alle Adressen in 15 Minuten, 30 am Tag.
Von einem bekannten Gerät aus (Cookie nach einer vollständigen Anmeldung, siehe
begrenzung.py) zählt nur ein eigener Zähler mit 10 Fehlversuchen in 15 Minuten.
So kann ein Fremder mit den Konto-Grenzen keine Passwörter durchprobieren, den
Inhaber auf dessen bekanntem Gerät aber auch nicht aussperren.

Falsche Codes der Zwei-Faktor-Anmeldung zählen genauso.
"""

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.backends import ModelBackend
from django.contrib.auth.signals import user_logged_in, user_login_failed
from django.core.exceptions import PermissionDenied

from .begrenzung import adressgruppe, bekanntes_geraet, erreicht, geraet_merken, loeschen, schluessel, zaehlen

VIERTELSTUNDE = timedelta(minutes=15)
TAG = timedelta(days=1)
# (Art, Grenze, Zeitraum)
GRENZEN_UNBEKANNT = (
    ("konto-adresse", 5, VIERTELSTUNDE),
    ("adresse", 20, VIERTELSTUNDE),
    ("adresse-tag", 100, TAG),
    ("konto", 10, VIERTELSTUNDE),
    ("konto-tag", 30, TAG),
)
GRENZE_GERAET = 10

ANMELDUNG_ERFOLGT = "_service_calendar_anmeldung_erfolgt"


def _konto(benutzername):
    name = (benutzername or "").strip()
    benutzer_model = get_user_model()
    return benutzer_model._default_manager.filter(**{f"{benutzer_model.USERNAME_FIELD}__iexact": name}).first()


def _zaehler(request, benutzername):
    """Die Zähler, die für diesen Versuch gelten, als (Schlüssel, Grenze, Zeitraum)."""
    geraet = bekanntes_geraet(request, _konto(benutzername))
    if geraet is not None:
        return [(schluessel("geraet", geraet), GRENZE_GERAET, VIERTELSTUNDE)]
    adresse = adressgruppe(request)
    name = (benutzername or "").strip().casefold()
    teile = {"konto-adresse": (adresse, name), "adresse": (adresse,), "adresse-tag": (adresse,),
             "konto": (name,), "konto-tag": (name,)}
    return [(schluessel(art, *teile[art]), grenze, zeitraum) for art, grenze, zeitraum in GRENZEN_UNBEKANNT]


def gesperrt(request, benutzername):
    return any(erreicht(wert, grenze) for wert, grenze, _zeitraum in _zaehler(request, benutzername))


def fehlversuch_zaehlen(request, benutzername):
    for wert, _grenze, zeitraum in _zaehler(request, benutzername):
        zaehlen(wert, zeitraum)


def freigeben(request, benutzername):
    """Nach Erfolg: der Zähler für dieses Gerät oder für Konto und Adresse beginnt neu.

    Die Zähler für das ganze Konto und die Adresse bleiben, sonst könnte ein Angreifer
    sie mit einem eigenen, gültigen Konto immer wieder zurücksetzen."""
    loeschen(_zaehler(request, benutzername)[0][0])


def anmeldung_abgeschlossen(request):
    """Merkt vor, dass dieses Gerät nach der Antwort als bekannt gilt."""
    setattr(request, ANMELDUNG_ERFOLGT, True)


class AnmeldeSperre(ModelBackend):
    """Das normale Passwort-Backend von Django, das vorher prüft, ob der Absender gesperrt ist.

    Es ersetzt ModelBackend, statt davor zu stehen: mit nur einem Backend merken sich
    Sitzungen immer das richtige, und Djangos login() braucht keine Angabe dazu.
    """

    def authenticate(self, request, username=None, password=None, **kwargs):
        if request is not None and username and gesperrt(request, username):
            raise PermissionDenied  # Django bricht ab und prüft das Passwort gar nicht erst.
        return super().authenticate(request, username=username, password=password, **kwargs)


class BekanntesGeraetMiddleware:
    """Gibt dem Gerät nach einer vollständigen Anmeldung das Cookie für bekannte Geräte.

    Steht die Zwei-Faktor-Prüfung noch aus, wartet das Cookie auf den richtigen Code:
    sonst könnte jemand mit dem Passwort die Konto-Grenzen für das Raten von Codes umgehen.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        from .zweifaktor import SITZUNG_OFFEN
        benutzer = getattr(request, "user", None)
        sitzung = getattr(request, "session", None)
        if (getattr(request, ANMELDUNG_ERFOLGT, False) and getattr(benutzer, "is_authenticated", False)
                and sitzung is not None and not sitzung.get(SITZUNG_OFFEN)):
            geraet_merken(response, request, benutzer)
        return response


def _fehlgeschlagen(sender, credentials, request=None, **kwargs):
    if request is not None:
        fehlversuch_zaehlen(request, credentials.get("username", ""))


def _angemeldet(sender, request, user, **kwargs):
    if request is not None:
        freigeben(request, user.get_username())
        anmeldung_abgeschlossen(request)


def connect():
    user_login_failed.connect(_fehlgeschlagen, dispatch_uid="service_calendar.anmeldesperre.fehlgeschlagen")
    user_logged_in.connect(_angemeldet, dispatch_uid="service_calendar.anmeldesperre.angemeldet")
