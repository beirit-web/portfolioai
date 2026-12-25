"""Zwei-Faktor-Anmeldung im Portfolio-Admin, mit erfundenen Konten."""

import json
from io import StringIO

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import CommandError, call_command
from django.test import Client, TestCase, override_settings
from django.urls import reverse

from pages.login_security import DEVICE_COOKIE
from pages.models import ZweiFaktor
from service_calendar import totp

PASSWORD = "fictional-security-password"
LEARNING_LOGIN = "/deutschlive/api/auth/login/"
HOUSING_LOGIN = "/wohnungssuche-api/token-auth/"


@override_settings(
    DEBUG=True,
    LOGIN_REQUIRED=False,
    ADMIN_IP_WHITELIST=[],
    AUTH_PASSWORD_VALIDATORS=[],
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
    STORAGES={
        **settings.STORAGES,
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    },
)
class PortfolioZweiFaktorTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = get_user_model().objects.create_superuser("owner@example.test", "owner@example.test", PASSWORD)

    def einschalten(self):
        eintrag = ZweiFaktor.objects.create(benutzer=self.user, geheimnis=totp.neues_geheimnis(), aktiv=True)
        codes, eintrag.notfallcodes = totp.neue_notfallcodes()
        eintrag.save()
        return eintrag, codes

    def code(self, eintrag):
        return totp.code_fuer(eintrag.geheimnis, totp.aktueller_schritt())

    def admin_anmelden(self, client=None, **meta):
        return (client or self.client).post(reverse("admin:login"), {
            "username": self.user.username, "password": PASSWORD, "next": reverse("admin:index")}, **meta)

    def test_without_two_factor_the_password_is_enough(self):
        self.admin_anmelden()
        self.assertEqual(self.client.get(reverse("admin:index")).status_code, 200)

    def test_the_admin_waits_for_the_code_and_the_device_becomes_known_after_it(self):
        eintrag, _ = self.einschalten()
        self.admin_anmelden()
        self.assertNotIn(DEVICE_COOKIE, self.client.cookies)
        pruefen = reverse("admin:pages_zweifaktor_pruefen")
        response = self.client.get(reverse("admin:index"))
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response["Location"].startswith(pruefen + "?next="))
        self.assertEqual(self.client.get(pruefen).status_code, 200)
        response = self.client.post(pruefen, {"code": self.code(eintrag), "next": "https://example.test/"})
        self.assertEqual(response["Location"], reverse("admin:index"))
        self.assertTrue(self.client.cookies[DEVICE_COOKIE].value)
        self.assertEqual(self.client.get(reverse("admin:index")).status_code, 200)

    def test_every_login_route_waits_for_the_code(self):
        self.einschalten()
        # Über die normale Login-Seite angemeldet: der Admin bleibt trotzdem zu.
        self.client.post("/login/", {"action": "login", "username": self.user.username, "password": PASSWORD})
        self.assertEqual(self.client.get(reverse("admin:index")).status_code, 302)
        # DeutschLive: die App bekommt eine klare Antwort statt einer HTML-Umleitung.
        app = Client()
        login = app.post(LEARNING_LOGIN, {"username": self.user.username, "password": PASSWORD},
                         content_type="application/json")
        self.assertEqual(login.status_code, 200)
        response = app.get("/deutschlive/api/dashboard/")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json()["code"], "two_factor_required")
        self.assertEqual(app.get("/wohnungssuche-api/account-session/", HTTP_ACCEPT="application/json").status_code, 403)

    def test_the_housing_password_login_gives_no_token_with_two_factor(self):
        self.einschalten()
        response = self.client.post(HOUSING_LOGIN, {"username": self.user.username, "password": PASSWORD},
                                    content_type="application/json")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json()["code"], "two_factor_required")
        self.assertNotIn("token", response.json())
        self.assertNotIn(DEVICE_COOKIE, self.client.cookies)

    def test_wrong_codes_count_towards_the_login_budget_and_log_out(self):
        self.einschalten()
        pruefen = reverse("admin:pages_zweifaktor_pruefen")
        self.admin_anmelden(REMOTE_ADDR="198.51.100.10")
        for _attempt in range(4):
            self.assertEqual(self.client.post(pruefen, {"code": "000000"}, REMOTE_ADDR="198.51.100.10").status_code, 200)
        response = self.client.post(pruefen, {"code": "000000"}, REMOTE_ADDR="198.51.100.10")
        self.assertEqual(response["Location"], reverse("admin:login"))
        self.assertNotIn("_auth_user_id", self.client.session)

    def test_a_recovery_code_works_once(self):
        _eintrag, codes = self.einschalten()
        pruefen = reverse("admin:pages_zweifaktor_pruefen")
        self.admin_anmelden()
        self.assertEqual(self.client.post(pruefen, {"code": codes[0]}).status_code, 302)
        self.client.logout()
        self.admin_anmelden()
        self.assertEqual(self.client.post(pruefen, {"code": codes[0]}).status_code, 200)
        self.assertNotIn(codes[1], json.dumps(ZweiFaktor.objects.get().notfallcodes))

    def test_setting_up_on_the_phone(self):
        self.client.force_login(self.user)
        seite = reverse("admin:pages_zweifaktor_changelist")
        self.assertContains(self.client.get(seite), "Einrichten")
        response = self.client.post(seite, {"aktion": "starten"})
        eintrag = ZweiFaktor.objects.get(benutzer=self.user)
        self.assertContains(response, "otpauth://totp/Beirit%20Web%20Admin")
        response = self.client.post(seite, {"aktion": "bestaetigen", "code": self.code(eintrag)})
        self.assertContains(response, "Notfallcodes")
        eintrag.refresh_from_db()
        self.assertTrue(eintrag.aktiv)
        self.assertNotContains(self.client.get(seite), eintrag.geheimnis[:8])

    def test_the_emergency_command_switches_it_off(self):
        self.einschalten()
        out = StringIO()
        call_command("zweifaktor_aus", self.user.username, stdout=out)
        self.assertIn("ausgeschaltet", out.getvalue())
        self.assertFalse(ZweiFaktor.objects.exists())
        with self.assertRaises(CommandError):
            call_command("zweifaktor_aus", self.user.username, stdout=StringIO())
