"""Gemeinsamer Ablauf der Zwei-Faktor-Anmeldung für den Admin beider Projekte.

Die Sprachdienstleistungs-Seite (service_calendar/zweifaktor.py) und das Portfolio
(pages/zweifaktor.py) binden diesen Ablauf an ihre eigene Tabelle und ihre eigene
Login-Sperre. Diese Datei selbst greift auf keine Tabelle zu.

Ablauf:
- Nach erfolgreichem Passwort setzt ein Signal das Sitzungsmerkmal SITZUNG_OFFEN,
  wenn für das Konto die Zwei-Faktor-Anmeldung aktiv ist.
- Solange es gesetzt ist, lässt die Middleware nur die Code-Prüfung, die Abmeldung
  und statische Dateien zu: Seiten leiten auf die Prüfung um, Apps bekommen 403.
- Falsche Codes zählen zur Login-Sperre: nach zu vielen folgt die Abmeldung.
- Erst nach dem richtigen Code gilt das Gerät als bekannt.
"""

import hmac
from urllib.parse import urlencode

from django.conf import settings
from django.contrib import admin, messages
from django.contrib.auth import logout
from django.http import HttpResponseForbidden, HttpResponseRedirect
from django.template.response import TemplateResponse
from django.urls import NoReverseMatch, path, reverse
from django.utils import timezone
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect

from . import totp

SITZUNG_OFFEN = "zweifaktor_offen"


class ZweiFaktorAblauf:
    """Bindung an ein Projekt: Tabelle, Name in der App und Login-Sperre."""

    aussteller = ""
    pruefseite_name = ""  # Name der Prüfseite im Admin, ohne „admin:“

    # --- vom Projekt festgelegt -------------------------------------------------------
    def modell(self):
        raise NotImplementedError

    def gesperrt(self, request, name):
        raise NotImplementedError

    def fehlversuch(self, request, name):
        raise NotImplementedError

    def freigeben(self, request, name):
        """Nach einem richtigen Code; ohne eigene Zählung nichts zu tun."""

    def abgeschlossen(self, request):
        """Nach dem richtigen Code: das Gerät gilt danach als bekannt."""

    def antwort_ohne_code(self, request):
        """Antwort auf eine Anfrage, die nicht umgeleitet werden kann."""
        return HttpResponseForbidden("Bitte zuerst den Code aus der Authenticator-App eingeben.")

    def fuer_app(self, request):
        """Anfragen von Apps (JSON) bekommen keine Umleitung auf eine HTML-Seite."""
        return "application/json" in request.headers.get("Accept", "") or "/api/" in request.path

    # --- gemeinsam --------------------------------------------------------------------
    def einrichtungslink(self, geheimnis, kontoname):
        return totp.einrichtungslink(geheimnis, kontoname, self.aussteller)

    def aktiver_eintrag(self, benutzer):
        if not getattr(benutzer, "is_authenticated", False):
            return None
        return self.modell().objects.filter(benutzer=benutzer, aktiv=True).first()

    def code_pruefen(self, eintrag, eingabe):
        """True, wenn der App-Code oder ein Notfallcode stimmt. Beides gilt nur einmal."""
        modell = self.modell()
        eingabe = (eingabe or "").strip()
        schritt = totp.passender_schritt(eintrag.geheimnis, eingabe)
        if schritt is not None:
            # Nur hochsetzen, wenn der Schritt neuer ist: so gilt ein Code auch bei
            # gleichzeitigen Anfragen nur ein einziges Mal.
            return modell.objects.filter(pk=eintrag.pk, letzter_schritt__lt=schritt).update(
                letzter_schritt=schritt) == 1
        gesucht = totp.notfallcode_hash(eingabe)
        eintrag.refresh_from_db(fields=["notfallcodes"])
        for gespeichert in eintrag.notfallcodes:
            if hmac.compare_digest(gespeichert, gesucht):
                rest = [wert for wert in eintrag.notfallcodes if wert != gespeichert]
                modell.objects.filter(pk=eintrag.pk).update(notfallcodes=rest)
                eintrag.notfallcodes = rest
                return True
        return False

    def aktivieren(self, eintrag, eingabe):
        """Schaltet ein, wenn der erste Code stimmt; gibt dann die Notfallcodes zurück."""
        schritt = totp.passender_schritt(eintrag.geheimnis, eingabe)
        if schritt is None:
            return None
        codes, hashes = totp.neue_notfallcodes()
        eintrag.aktiv, eintrag.letzter_schritt, eintrag.notfallcodes = True, schritt, hashes
        eintrag.eingerichtet_am = timezone.now()
        eintrag.save()
        return codes

    def code_stimmt(self, request, eintrag, eingabe):
        """True oder False; None, wenn der Absender (jetzt) gesperrt ist."""
        name = request.user.get_username()
        if self.gesperrt(request, name):
            return None
        if self.code_pruefen(eintrag, eingabe):
            self.freigeben(request, name)
            return True
        self.fehlversuch(request, name)
        return None if self.gesperrt(request, name) else False

    def pruefseite(self):
        try:
            return reverse(f"admin:{self.pruefseite_name}")
        except NoReverseMatch:
            return None

    def sicheres_ziel(self, request, ziel):
        if ziel and url_has_allowed_host_and_scheme(ziel, allowed_hosts={request.get_host()},
                                                    require_https=request.is_secure()):
            return ziel
        try:
            return reverse("admin:index")
        except NoReverseMatch:
            return "/"

    def angemeldet(self, sender, request, user, **kwargs):
        """Empfänger für user_logged_in."""
        if request is not None and hasattr(request, "session") and self.aktiver_eintrag(user) is not None:
            request.session[SITZUNG_OFFEN] = True

    def offen(self, request):
        """True, solange nach dem Passwort der Code noch fehlt."""
        sitzung = getattr(request, "session", None)
        if sitzung is None or not sitzung.get(SITZUNG_OFFEN):
            return False
        if self.aktiver_eintrag(getattr(request, "user", None)) is None:
            # Inzwischen abgeschaltet oder abgemeldet: das Merkmal ist überflüssig.
            sitzung.pop(SITZUNG_OFFEN, None)
            return False
        return True

    def ausschalten(self, benutzername):
        """Notschalter für die Kommandozeile; True, wenn es etwas auszuschalten gab."""
        geloescht, _ = self.modell().objects.filter(benutzer__username=benutzername).delete()
        return bool(geloescht)


class ZweiFaktorMiddlewareBasis:
    """Lässt nach dem Passwort nur die Code-Prüfung, die Abmeldung und statische Dateien zu."""

    ablauf = None

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if self.ablauf.offen(request) and not self._frei(request.path):
            ziel = self.ablauf.pruefseite()
            if ziel is not None and request.method in ("GET", "HEAD") and not self.ablauf.fuer_app(request):
                return HttpResponseRedirect(f"{ziel}?{urlencode({'next': request.get_full_path()})}")
            return self.ablauf.antwort_ohne_code(request)
        return self.get_response(request)

    def _frei(self, pfad):
        frei = [self.ablauf.pruefseite()]
        try:
            frei.append(reverse("admin:logout"))
        except NoReverseMatch:
            pass
        statisch = getattr(settings, "STATIC_URL", None) or ""
        return (pfad in frei or pfad.rstrip("/").endswith("/logout")
                or bool(statisch.startswith("/") and pfad.startswith(statisch)))


def _darf(request):
    return request.user.is_active and request.user.is_staff


class ZweiFaktorAdminBasis(admin.ModelAdmin):
    """Der Menüpunkt öffnet die Einstellung des angemeldeten Kontos, keine Liste.

    Jedes Konto sieht und ändert nur seine eigene Einstellung."""

    ablauf = None

    def has_module_permission(self, request):
        return _darf(request)

    def has_view_permission(self, request, obj=None):
        return _darf(request) and (obj is None or obj.benutzer_id == request.user.pk)

    has_change_permission = has_view_permission

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def get_urls(self):
        # Die Prüfung braucht nur eine Anmeldung, nicht Admin-Rechte: auch ein Konto,
        # dem die Rechte inzwischen fehlen, kann den Code eingeben oder sich abmelden.
        pruefen = path("pruefen/", csrf_protect(never_cache(self.pruefen)), name=self.ablauf.pruefseite_name)
        return [pruefen, *super().get_urls()]

    def change_view(self, request, object_id, form_url="", extra_context=None):
        return HttpResponseRedirect(reverse(f"{self.admin_site.name}:{self.opts.app_label}_zweifaktor_changelist"))

    def _seite(self, request, vorlage, **inhalt):
        context = {**self.admin_site.each_context(request), "opts": self.model._meta, **inhalt}
        return TemplateResponse(request, vorlage, context)

    def _zur_anmeldung(self, request):
        logout(request)
        messages.error(request, "Zu viele falsche Codes. Bitte später erneut anmelden.")
        return HttpResponseRedirect(reverse(f"{self.admin_site.name}:login"))

    # --- Einrichtung ----------------------------------------------------------------

    def changelist_view(self, request, extra_context=None):
        if not _darf(request):
            return HttpResponseRedirect(reverse(f"{self.admin_site.name}:index"))
        modell, ablauf = self.model, self.ablauf
        eintrag = modell.objects.filter(benutzer=request.user).first()
        aktion = request.POST.get("aktion") if request.method == "POST" else None
        fehler, notfallcodes = "", None

        if aktion == "starten" and not (eintrag and eintrag.aktiv):
            eintrag, _ = modell.objects.update_or_create(
                benutzer=request.user, defaults={"geheimnis": totp.neues_geheimnis(), "aktiv": False,
                                                 "letzter_schritt": 0, "notfallcodes": []})
        elif aktion == "bestaetigen" and eintrag and not eintrag.aktiv:
            notfallcodes = ablauf.aktivieren(eintrag, request.POST.get("code", ""))
            if notfallcodes is None:
                fehler = "Der Code stimmt nicht. Bitte den aktuellen Code aus der App eingeben."
        elif aktion in ("abschalten", "neue_notfallcodes") and eintrag and eintrag.aktiv:
            stimmt = ablauf.code_stimmt(request, eintrag, request.POST.get("code", ""))
            if stimmt is None:
                return self._zur_anmeldung(request)
            if not stimmt:
                fehler = "Der Code stimmt nicht."
            elif aktion == "abschalten":
                eintrag.delete()
                messages.success(request, "Die Zwei-Faktor-Anmeldung ist ausgeschaltet.")
                return HttpResponseRedirect(request.path)
            else:
                notfallcodes, eintrag.notfallcodes = totp.neue_notfallcodes()
                eintrag.save(update_fields=["notfallcodes"])

        inhalt = {"title": "Zwei-Faktor-Anmeldung", "eintrag": eintrag, "fehler": fehler,
                  "notfallcodes": notfallcodes}
        if eintrag and not eintrag.aktiv:
            inhalt["link"] = ablauf.einrichtungslink(eintrag.geheimnis, request.user.get_username())
            inhalt["schluessel"] = totp.lesbarer_schluessel(eintrag.geheimnis)
        return self._seite(request, "admin/zweifaktor/einrichten.html", **inhalt)

    # --- Prüfung nach dem Passwort --------------------------------------------------

    def pruefen(self, request):
        ablauf = self.ablauf
        if not request.user.is_authenticated:
            return HttpResponseRedirect(reverse(f"{self.admin_site.name}:login"))
        ziel = ablauf.sicheres_ziel(request, request.POST.get("next") or request.GET.get("next"))
        eintrag = ablauf.aktiver_eintrag(request.user)
        if not request.session.get(SITZUNG_OFFEN) or eintrag is None:
            request.session.pop(SITZUNG_OFFEN, None)
            return HttpResponseRedirect(ziel)
        fehler = ""
        if request.method == "POST":
            stimmt = ablauf.code_stimmt(request, eintrag, request.POST.get("code", ""))
            if stimmt is None:
                return self._zur_anmeldung(request)
            if stimmt:
                del request.session[SITZUNG_OFFEN]
                request.session.cycle_key()  # neue Sitzungskennung nach dem zweiten Schritt
                ablauf.abgeschlossen(request)  # erst jetzt gilt das Gerät als bekannt
                return HttpResponseRedirect(ziel)
            fehler = "Der Code stimmt nicht. Bitte den aktuellen Code oder einen Notfallcode eingeben."
        return self._seite(request, "admin/zweifaktor/pruefen.html", title="Code eingeben", fehler=fehler, next=ziel)


def ausschalten_befehl(ablauf):
    """Ein manage.py-Befehl „zweifaktor_aus <benutzername>“ für den Notfall."""
    from django.core.management.base import BaseCommand, CommandError

    class Command(BaseCommand):
        help = "Schaltet die Zwei-Faktor-Anmeldung für ein Konto aus (Notfall, z. B. Handy verloren)."

        def add_arguments(self, parser):
            parser.add_argument("benutzername")

        def handle(self, *args, benutzername, **options):
            if not ablauf.ausschalten(benutzername):
                raise CommandError(f"Für „{benutzername}“ ist keine Zwei-Faktor-Anmeldung eingerichtet.")
            self.stdout.write(f"Zwei-Faktor-Anmeldung für „{benutzername}“ ist ausgeschaltet.")

    return Command
