from datetime import timedelta
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from pages.models import LoginAttemptBucket


LEARNING_LOGIN = "/deutschlive/api/auth/login/"
LEGACY_LOGIN = "/api/auth/login/"
PASSWORD = "fictional-security-password"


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
class SharedLoginBudgetTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = get_user_model().objects.create_user(
            username="security@example.test",
            email="security-alias@example.test",
            password=PASSWORD,
            is_staff=True,
        )

    def login_routes(self):
        return (
            ("/login/", False, 200),
            (LEARNING_LOGIN, True, 400),
            (LEGACY_LOGIN, True, 400),
            (f"/{settings.AUTH_URL_PREFIX.strip('/')}/login/", False, 200),
            (f"/{settings.ADMIN_URL.strip('/')}/login/", False, 200),
        )

    def post_login(self, client, path=LEARNING_LOGIN, *, json=True,
                   username=None, password="fictional-wrong-password", **headers):
        data = {"username": username or self.user.username, "password": password}
        if json:
            return client.post(path, data, content_type="application/json", **headers)
        return client.post(path, data, **headers)

    def test_configured_django_login_renders_the_portfolio_login(self):
        response = self.client.get(f"/{settings.AUTH_URL_PREFIX.strip('/')}/login/")
        self.assertEqual(response.status_code, 200)
        self.assertTemplateUsed(response, "pages/login.html")

    def test_rotating_login_routes_uses_one_shared_budget(self):
        routes = self.login_routes()
        for path, uses_json, failure_status in routes:
            with self.subTest(allowed_path=path):
                response = self.post_login(self.client, path, json=uses_json)
                self.assertEqual(response.status_code, failure_status)

        for path, uses_json, _failure_status in routes:
            with self.subTest(blocked_path=path):
                response = self.post_login(Client(), path, json=uses_json)
                self.assertEqual(response.status_code, 429)
                self.assertEqual(response["Retry-After"], "900")
                if uses_json:
                    self.assertEqual(response.json()["code"], "login_rate_limited")

    def test_the_login_reads_the_same_username_as_the_lock(self):
        # Als Formular gelesen steht hier ein anderer Name als im JSON-Objekt.
        body = '{"username": "&username=missing-example&", "username": "%s", "password": "%s"}' % (
            self.user.username, PASSWORD)
        for path in (LEARNING_LOGIN, LEGACY_LOGIN):
            for content_type in ("application/x-www-form-urlencoded", "multipart/form-data; boundary=x", "text/plain", ""):
                with self.subTest(path=path, content_type=content_type):
                    LoginAttemptBucket.objects.all().delete()
                    client = Client()
                    response = client.post(path, body, content_type=content_type)
                    self.assertEqual(response.status_code, 400)
                    self.assertEqual(response.json()["code"], "invalid_input")
                    self.assertNotIn("_auth_user_id", client.session)

    def test_a_repeated_json_username_counts_for_the_account_that_signs_in(self):
        for attempt in range(6):
            body = '{"username": "missing-%d", "username": "%s", "password": "fictional-wrong-password"}' % (
                attempt, self.user.username)
            response = Client().post(LEARNING_LOGIN, body, content_type="application/json")
            self.assertEqual(response.status_code, 400 if attempt < 5 else 429)

    def test_username_email_case_and_whitespace_share_the_budget(self):
        identifiers = (
            self.user.username,
            self.user.email,
            self.user.username.upper(),
            f" {self.user.email.upper()} ",
            f" {self.user.username} ",
        )
        for identifier in identifiers:
            self.assertEqual(self.post_login(self.client, username=identifier).status_code, 400)
        self.assertEqual(self.post_login(self.client).status_code, 429)

    def test_unicode_username_and_email_aliases_share_the_account_budget(self):
        identifiers = (
            "ｓｅｃｕｒｉｔｙ@example.test",
            self.user.username,
            "ｓｅｃｕｒｉｔｙ-alias@example.test",
            self.user.email.upper(),
            " ＳＥＣＵＲＩＴＹ@example.test ",
        )
        for index, identifier in enumerate(identifiers):
            path = LEGACY_LOGIN if index % 2 else LEARNING_LOGIN
            self.assertEqual(self.post_login(self.client, path, username=identifier).status_code, 400)
        # Alle Schreibweisen landen in derselben Gruppe aus fünf Zählern (Adresse+Konto, Adresse, Konto).
        self.assertEqual(LoginAttemptBucket.objects.count(), 5)
        for identifier in (self.user.username, self.user.email, identifiers[0]):
            with self.subTest(identifier=identifier):
                self.assertEqual(self.post_login(Client(), username=identifier).status_code, 429)

    def test_stored_budget_keys_cannot_be_recomputed_without_the_secret_key(self):
        import hashlib
        from pages.account_security import consume_budget
        consume_budget("signup:peer", "198.51.100.7", 50)
        self.post_login(self.client, username="missing-example")
        plain = {
            hashlib.sha256(b"account:signup:peer:198.51.100.7").hexdigest(),
            hashlib.sha256(b"peer|127.0.0.1").hexdigest(),
        }
        keys = set(LoginAttemptBucket.objects.values_list("key", flat=True))
        self.assertEqual(len(keys), 6)
        self.assertFalse(keys & plain)

    def test_unicode_aliases_share_the_budget_before_an_account_exists(self):
        for identifier in (
            "missing-example", "ｍｉｓｓｉｎｇ-example", "ＭＩＳＳＩＮＧ-example",
            " missing-example ", "ｍｉｓｓｉｎｇ-ｅｘａｍｐｌｅ",
        ):
            self.assertEqual(self.post_login(self.client, username=identifier).status_code, 400)
        # Alle Schreibweisen landen in derselben Gruppe aus fünf Zählern (Adresse+Konto, Adresse, Konto).
        self.assertEqual(LoginAttemptBucket.objects.count(), 5)
        self.assertEqual(self.post_login(Client(), username="missing-example").status_code, 429)

    def test_forwarded_header_changes_cannot_reset_the_direct_peer_budget(self):
        for attempt in range(5):
            response = self.post_login(
                self.client,
                REMOTE_ADDR="192.0.2.10",
                HTTP_X_FORWARDED_FOR=f"198.51.100.{attempt + 1}",
                HTTP_X_REAL_IP=f"203.0.113.{attempt + 1}",
                HTTP_FORWARDED=f"for=198.51.100.{attempt + 1}",
            )
            self.assertEqual(response.status_code, 400)
        blocked = self.post_login(
            Client(),
            REMOTE_ADDR="192.0.2.10",
            HTTP_X_FORWARDED_FOR="203.0.113.99",
            HTTP_X_REAL_IP="203.0.113.98",
            HTTP_FORWARDED="for=203.0.113.97",
        )
        self.assertEqual(blocked.status_code, 429)

    def test_blocked_account_does_not_consume_other_account_or_peer_budgets(self):
        for _attempt in range(5):
            self.assertEqual(self.post_login(self.client, REMOTE_ADDR="192.0.2.10").status_code, 400)
        self.assertEqual(self.post_login(self.client, REMOTE_ADDR="192.0.2.10").status_code, 429)
        self.assertEqual(self.post_login(self.client, REMOTE_ADDR="192.0.2.11").status_code, 400)
        other = self.post_login(self.client, username="another-example", REMOTE_ADDR="192.0.2.10")
        self.assertEqual(other.status_code, 400)

    def test_successful_login_on_each_route_resets_the_shared_budget(self):
        for path, uses_json, _failure_status in self.login_routes():
            with self.subTest(path=path):
                LoginAttemptBucket.objects.all().delete()
                for _attempt in range(4):
                    self.assertEqual(self.post_login(Client()).status_code, 400)
                success = self.post_login(Client(), path, json=uses_json, password=PASSWORD)
                self.assertEqual(success.status_code, 200 if uses_json else 302)
                for _attempt in range(5):
                    self.assertEqual(self.post_login(Client()).status_code, 400)
                self.assertEqual(self.post_login(Client()).status_code, 429)

    def test_expired_budget_allows_new_attempts_at_the_window_boundary(self):
        started_at = timezone.now()
        with patch("pages.login_security.timezone.now", return_value=started_at):
            for _attempt in range(5):
                self.assertEqual(self.post_login(self.client).status_code, 400)
        with patch("pages.login_security.timezone.now", return_value=started_at + timedelta(seconds=899)):
            self.assertEqual(self.post_login(Client()).status_code, 429)
        with patch("pages.login_security.timezone.now", return_value=started_at + timedelta(seconds=900)):
            self.assertEqual(self.post_login(Client()).status_code, 400)

    def known_device(self):
        """Ein Client nach einer erfolgreichen Anmeldung, wieder abgemeldet, mit seinem Geräte-Cookie."""
        from pages.login_security import DEVICE_COOKIE
        client = Client()
        response = self.post_login(client, LEARNING_LOGIN, password=PASSWORD, REMOTE_ADDR="192.0.2.50")
        self.assertEqual(response.status_code, 200)
        value = client.cookies[DEVICE_COOKIE].value
        client.logout()
        client.cookies[DEVICE_COOKIE] = value
        return client

    def test_many_addresses_lock_the_account_only_for_unknown_devices(self):
        phone = self.known_device()
        for number in range(10):
            self.assertEqual(self.post_login(Client(), REMOTE_ADDR=f"203.0.113.{number + 1}").status_code, 400)
        self.assertEqual(self.post_login(Client(), password=PASSWORD, REMOTE_ADDR="198.51.100.20").status_code, 429)
        # Das bekannte Gerät des Inhabers kommt trotzdem herein, auch von einer der Adressen.
        response = self.post_login(phone, LEARNING_LOGIN, password=PASSWORD, REMOTE_ADDR="203.0.113.1")
        self.assertEqual(response.status_code, 200)

    def test_one_address_trying_many_accounts_is_limited(self):
        for number in range(20):
            self.post_login(Client(), username=f"missing-{number}@example.test", REMOTE_ADDR="203.0.113.99")
        self.assertEqual(self.post_login(Client(), password=PASSWORD, REMOTE_ADDR="203.0.113.99").status_code, 429)

    def test_successful_logins_do_not_use_up_the_daily_account_budget(self):
        for _attempt in range(35):
            client = Client()
            self.assertEqual(self.post_login(client, password=PASSWORD, REMOTE_ADDR="198.51.100.60").status_code, 200)

    @override_settings(SESSION_COOKIE_SECURE=True)
    def test_the_device_cookie_is_protected_and_expires(self):
        from pages.login_security import DEVICE_COOKIE, DEVICE_MAX_AGE
        client = Client()
        self.assertEqual(self.post_login(client, LEARNING_LOGIN, password=PASSWORD).status_code, 200)
        cookie = client.cookies[DEVICE_COOKIE]
        self.assertTrue(cookie["httponly"])
        self.assertTrue(cookie["secure"])
        self.assertEqual(cookie["samesite"], "Lax")
        self.assertEqual(int(cookie["max-age"]), DEVICE_MAX_AGE)
        # Das Cookie ist an genau dieses Konto gebunden.
        from django.test import RequestFactory
        from pages.login_security import known_device
        request = RequestFactory().get("/")
        request.COOKIES = {DEVICE_COOKIE: cookie.value}
        self.assertIsNotNone(known_device(request, self.user))
        other = get_user_model().objects.create_user("other@example.test", "other@example.test", PASSWORD)
        self.assertIsNone(known_device(request, other))
        request.COOKIES = {DEVICE_COOKIE: cookie.value[:-2] + "xx"}
        self.assertIsNone(known_device(request, self.user))

    def test_a_known_device_still_needs_the_password_and_has_a_fixed_limit(self):
        phone = self.known_device()
        for _attempt in range(10):
            self.assertEqual(self.post_login(phone, REMOTE_ADDR="192.0.2.50").status_code, 400)
        self.assertEqual(self.post_login(phone, LEARNING_LOGIN, password=PASSWORD, REMOTE_ADDR="192.0.2.50").status_code, 429)

    def test_an_own_account_cannot_erase_failed_attempts(self):
        get_user_model().objects.create_user("attacker@example.test", "attacker@example.test", PASSWORD, is_staff=True)
        for number in range(19):
            self.post_login(Client(), username=f"missing-{number}@example.test", REMOTE_ADDR="203.0.113.70")
        own = self.post_login(Client(), LEARNING_LOGIN, username="attacker@example.test", password=PASSWORD,
                              REMOTE_ADDR="203.0.113.70")
        self.assertEqual(own.status_code, 200)
        self.assertEqual(self.post_login(Client(), username="missing-x@example.test", REMOTE_ADDR="203.0.113.70").status_code, 400)
        # Die eigene Anmeldung hat nur ihren eigenen Versuch zurückgegeben: die Adresse ist jetzt gesperrt.
        self.assertEqual(self.post_login(Client(), password=PASSWORD, REMOTE_ADDR="203.0.113.70").status_code, 429)

    def test_missing_and_existing_accounts_are_limited_alike(self):
        for username in (self.user.username, "missing-account@example.test"):
            with self.subTest(username=username):
                LoginAttemptBucket.objects.all().delete()
                for number in range(10):
                    self.assertEqual(self.post_login(Client(), username=username, REMOTE_ADDR=f"203.0.113.{number + 1}").status_code, 400)
                blocked = self.post_login(Client(), username=username, REMOTE_ADDR="198.51.100.80")
                self.assertEqual(blocked.status_code, 429)
                self.assertEqual(blocked.json()["code"], "login_rate_limited")

    def test_the_account_limit_covers_every_login_route(self):
        for number in range(10):
            self.post_login(Client(), REMOTE_ADDR=f"203.0.113.{number + 1}")
        for path, json, _status in self.login_routes():
            with self.subTest(path=path):
                response = self.post_login(Client(), path, json=json, password=PASSWORD, REMOTE_ADDR="198.51.100.90")
                self.assertEqual(response.status_code, 429)

    def test_ipv6_addresses_count_per_64_network(self):
        for number in range(5):
            self.assertEqual(self.post_login(Client(), REMOTE_ADDR=f"2001:db8:1:2::{number + 1}").status_code, 400)
        self.assertEqual(self.post_login(Client(), password=PASSWORD, REMOTE_ADDR="2001:db8:1:2:ffff::9").status_code, 429)
        self.assertEqual(self.post_login(Client(), REMOTE_ADDR="2001:db8:1:3::1").status_code, 400)

    def test_a_password_reset_makes_the_browser_a_known_device(self):
        from django.contrib.auth.tokens import default_token_generator
        from django.urls import reverse
        from django.utils.encoding import force_bytes
        from django.utils.http import urlsafe_base64_encode
        from pages.login_security import DEVICE_COOKIE
        for number in range(10):
            self.post_login(Client(), REMOTE_ADDR=f"203.0.113.{number + 1}")
        browser = Client()
        link = reverse("password_reset_confirm", kwargs={
            "uidb64": urlsafe_base64_encode(force_bytes(self.user.pk)),
            "token": default_token_generator.make_token(self.user)})
        form_url = browser.get(link, REMOTE_ADDR="198.51.100.95")["Location"]
        response = browser.post(form_url, {"new_password1": "fictional-reset-password-77",
                                           "new_password2": "fictional-reset-password-77"}, REMOTE_ADDR="198.51.100.95")
        self.assertEqual(response.status_code, 302)
        self.assertIn(DEVICE_COOKIE, browser.cookies)
        login = self.post_login(browser, LEARNING_LOGIN, password="fictional-reset-password-77", REMOTE_ADDR="198.51.100.95")
        self.assertEqual(login.status_code, 200)

    def test_a_known_device_loses_trust_with_a_new_password(self):
        phone = self.known_device()
        self.user.set_password("fictional-changed-password")
        self.user.save()
        for _attempt in range(5):
            self.post_login(phone, REMOTE_ADDR="192.0.2.50")
        # Ohne gültiges Geräte-Cookie gilt wieder die Grenze für Adresse und Konto.
        self.assertEqual(self.post_login(phone, REMOTE_ADDR="192.0.2.50").status_code, 429)


@override_settings(
    DEBUG=True,
    LOGIN_REQUIRED=False,
    AUTH_PASSWORD_VALIDATORS=[],
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
)
class PasswordBoundTokenTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="token-security-example",
            email="token-security@example.test",
            password=PASSWORD,
        )

    def test_learning_password_change_rejects_old_cookie_even_with_a_current_session(self):
        login = self.client.post(LEARNING_LOGIN, {
            "username": self.user.username, "password": PASSWORD,
        }, content_type="application/json")
        self.assertEqual(login.status_code, 200)
        old_token = self.client.cookies["learning_auth_token"].value
        self.assertEqual(self.client.get("/deutschlive/api/dashboard/").status_code, 200)
        self.user.set_password("fictional-new-password")
        self.user.save(update_fields=["password"])

        current_session = Client()
        current_session.force_login(self.user)
        current_session.cookies["learning_auth_token"] = old_token
        self.assertEqual(current_session.get("/deutschlive/api/dashboard/").status_code, 401)
        login = current_session.post(LEARNING_LOGIN, {
            "username": self.user.username, "password": "fictional-new-password",
        }, content_type="application/json")
        self.assertEqual(login.status_code, 200)
        self.assertEqual(current_session.get("/deutschlive/api/dashboard/").status_code, 200)

    @override_settings(AUTH_TOKEN_MAX_AGE=60)
    def test_learning_expired_cookie_is_rejected_while_session_is_current(self):
        issued_at = 1_900_000_000
        with patch("django.core.signing.time.time", return_value=issued_at):
            login = self.client.post(LEARNING_LOGIN, {
                "username": self.user.username, "password": PASSWORD,
            }, content_type="application/json")
            self.assertEqual(login.status_code, 200)
        old_token = self.client.cookies["learning_auth_token"].value
        current_session = Client()
        current_session.force_login(self.user)
        current_session.cookies["learning_auth_token"] = old_token
        with patch("django.core.signing.time.time", return_value=issued_at + 61):
            self.assertEqual(current_session.get("/deutschlive/api/dashboard/").status_code, 401)
