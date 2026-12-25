"""Zwei-Faktor-Anmeldung im Admin der Sprachdienstleistungs-Seite.

Der Ablauf steht in zweifaktor_basis.py und gilt genauso im Portfolio. Hier wird er
an die eigene Tabelle und an die Anmeldesperre (anmeldesperre.py) gebunden.
"""

from django.contrib.auth.signals import user_logged_in

from . import totp
from .zweifaktor_basis import SITZUNG_OFFEN, ZweiFaktorAblauf, ZweiFaktorMiddlewareBasis

__all__ = ["SITZUNG_OFFEN", "ablauf", "connect", "ZweiFaktorMiddleware"]


class _Ablauf(ZweiFaktorAblauf):
    aussteller = "Sprachdienstleistungen Admin"
    pruefseite_name = "service_calendar_zweifaktor_pruefen"

    def modell(self):
        from .models import ZweiFaktor
        return ZweiFaktor

    def gesperrt(self, request, name):
        from . import anmeldesperre
        return anmeldesperre.gesperrt(request, name)

    def fehlversuch(self, request, name):
        from . import anmeldesperre
        anmeldesperre.fehlversuch_zaehlen(request, name)

    def freigeben(self, request, name):
        from . import anmeldesperre
        anmeldesperre.freigeben(request, name)

    def abgeschlossen(self, request):
        from . import anmeldesperre
        anmeldesperre.anmeldung_abgeschlossen(request)


ablauf = _Ablauf()

# Kurze Namen für Tests und andere Module.
code_fuer = totp.code_fuer
aktueller_schritt = totp.aktueller_schritt
passender_schritt = totp.passender_schritt
neues_geheimnis = totp.neues_geheimnis
lesbarer_schluessel = totp.lesbarer_schluessel
einrichtungslink = ablauf.einrichtungslink
aktivieren = ablauf.aktivieren
code_pruefen = ablauf.code_pruefen
aktiver_eintrag = ablauf.aktiver_eintrag


def connect():
    user_logged_in.connect(ablauf.angemeldet, dispatch_uid="service_calendar.zweifaktor.angemeldet")


class ZweiFaktorMiddleware(ZweiFaktorMiddlewareBasis):
    ablauf = ablauf
