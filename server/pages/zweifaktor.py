"""Zwei-Faktor-Anmeldung im Portfolio-Admin.

Derselbe Ablauf wie auf der Sprachdienstleistungs-Seite (service_calendar/zweifaktor_basis.py),
hier gebunden an die eigene Tabelle und das gemeinsame Login-Budget (login_security.py).
Solange nach dem Passwort der Code fehlt, wartet die ganze Sitzung: Seiten leiten auf
die Prüfung im Admin um, DeutschLive und die Wohnungssuche bekommen „two_factor_required“.
"""

from django.contrib.auth.signals import user_logged_in
from django.http import HttpResponseForbidden, JsonResponse

from service_calendar.zweifaktor_basis import (
    SITZUNG_OFFEN, ZweiFaktorAblauf, ZweiFaktorAdminBasis, ZweiFaktorMiddlewareBasis,
)

__all__ = ["SITZUNG_OFFEN", "ablauf", "connect", "ZweiFaktorAdmin", "ZweiFaktorMiddleware"]

ANTWORT_APP = "Für dieses Konto ist die Zwei-Faktor-Anmeldung eingeschaltet. Bitte zuerst im Admin den Code eingeben."


class _Ablauf(ZweiFaktorAblauf):
    aussteller = "Beirit Web Admin"
    pruefseite_name = "pages_zweifaktor_pruefen"

    def modell(self):
        from .models import ZweiFaktor
        return ZweiFaktor

    def gesperrt(self, request, name):
        from .login_security import login_blocked
        return login_blocked(request, name)

    def fehlversuch(self, request, name):
        from .login_security import consume_login_attempt
        consume_login_attempt(request, name)

    def abgeschlossen(self, request):
        # Die Login-Middleware gibt dem Gerät nach dieser Antwort das Cookie für bekannte Geräte.
        request.login_device_user = request.user

    def fuer_app(self, request):
        from config.error_views import wants_json_error_response
        return wants_json_error_response(request)

    def antwort_ohne_code(self, request):
        if self.fuer_app(request):
            return JsonResponse({"error": ANTWORT_APP, "code": "two_factor_required"}, status=403)
        return HttpResponseForbidden(ANTWORT_APP)


ablauf = _Ablauf()


def connect():
    user_logged_in.connect(ablauf.angemeldet, dispatch_uid="pages.zweifaktor.angemeldet")


def wartet_auf_code(request):
    """True, solange nach dem Passwort der Code noch fehlt."""
    return bool(getattr(request, "session", None) and request.session.get(SITZUNG_OFFEN))


class ZweiFaktorMiddleware(ZweiFaktorMiddlewareBasis):
    ablauf = ablauf


class ZweiFaktorAdmin(ZweiFaktorAdminBasis):
    ablauf = ablauf
