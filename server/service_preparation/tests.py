"""Boundary checks for public files and preservation of the existing backend."""

from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import re
import unittest
from html.parser import HTMLParser
from unittest.mock import Mock, patch

from .site import FILES, PreparationSite


class PreparationSiteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        deployed = Path(__file__).parent / "public"
        cls.root = deployed if deployed.exists() else Path(__file__).resolve().parents[2] / "apps/sprachdienstleistungen-preparation"
        cls.site = PreparationSite(cls.root)

    def test_only_allowlisted_assets_are_available(self):
        for filename, content_type in FILES.items():
            with self.subTest(filename=filename):
                status, headers, body = self.site.response("/" + filename)
                self.assertEqual(status, 200)
                self.assertEqual(headers["Content-Type"], content_type)
                if filename.endswith(".html"):
                    self.assertIn(b'<link rel="canonical"', body)
                else:
                    self.assertEqual(body, (self.root / filename).read_bytes())
                self.assertEqual(headers["X-Robots-Tag"], "noindex, nofollow")
                self.assertIn("form-action 'none'", headers["Content-Security-Policy"])
                self.assertIn("require-trusted-types-for 'script'; trusted-types 'none'", headers["Content-Security-Policy"])
                self.assertNotIn("Set-Cookie", headers)

    def test_head_matches_get_headers_without_body(self):
        for path in ["/", "/styles.css", "/portrait.webp", "/robots.txt"]:
            with self.subTest(path=path):
                status, headers, body = self.site.response(path)
                self.assertEqual(self.site.response(path, "HEAD"), (status, headers, b""))
                self.assertEqual(int(headers["Content-Length"]), len(body))

    def test_unknown_backend_routes_and_source_paths_are_not_served(self):
        for path in ["/example-admin/", "/api/calendar-availability/", "/healthz/", "/.env", "/../config/settings.py", "/%2e%2e/config/settings.py", "//index.html", "/site.py"]:
            with self.subTest(path=path):
                self.assertIsNone(self.site.response(path))

    def test_public_pages_and_legacy_booking_links_reject_writes(self):
        for path in ["/", "/impressum/", "/kontakt/", "/termin/", "/buchen/", "/spenden/", "/robots.txt"]:
            for method in ["POST", "PUT", "DELETE"]:
                with self.subTest(path=path, method=method):
                    status, headers, _ = self.site.response(path, method)
                    self.assertEqual(status, 405)
                    self.assertEqual(headers["Allow"], "GET, HEAD")

    def test_legacy_links_preserve_only_valid_language(self):
        for language in ["de", "ru"]:
            status, headers, _ = self.site.response("/ueber-mich/", query=f"lang={language}&next=https://example.com/")
            self.assertEqual(status, 302)
            self.assertEqual(headers["Location"], f"/?lang={language}#eugen")
        self.assertEqual(self.site.response("/impressum/", query="lang=unknown")[1]["Location"], "/impressum.html")
        self.assertEqual(self.site.response("/termin/")[1]["Location"], "/#terminkalender")

    def test_assets_are_cached_and_pages_are_revalidated(self):
        for path, expected in {
            "/": "no-cache", "/index.html": "no-cache", "/robots.txt": "no-cache",
            "/styles.css": "public, max-age=300", "/translations.js": "public, max-age=300",
            "/portrait.webp": "public, max-age=86400", "/favicon.svg": "public, max-age=86400",
        }.items():
            with self.subTest(path=path):
                headers = self.site.response(path)[1]
                self.assertEqual(headers["Cache-Control"], expected)
                self.assertEqual(headers["Cross-Origin-Resource-Policy"], "same-origin")

    def test_registration_is_closed(self):
        for path in ["/register", "/register/"]:
            with self.subTest(path=path):
                status, headers, _ = self.site.response(path)
                self.assertEqual((status, headers["Location"]), (302, "/"))
                self.assertEqual(self.site.response(path, "POST")[0], 405)

    def test_old_customer_login_and_profile_lead_home(self):
        for path in ["/login", "/login/", "/profil", "/profil/", "/profil/dokumente/1/download/"]:
            with self.subTest(path=path):
                status, headers, _ = self.site.response(path, query="next=/profil/")
                self.assertEqual((status, headers["Location"]), (302, "/"))
                # Kein Passwort erreicht mehr die alte Kundenanmeldung.
                self.assertEqual(self.site.response(path, "POST")[0], 405)
        for path in ["/loginx/", "/profile/"]:
            with self.subTest(path=path):
                self.assertIsNone(self.site.response(path))

    def test_old_pages_lead_home(self):
        for path in ["/handbuch", "/handbuch/", "/weltfrauentag/", "/wetter/", "/dolmetscher/", "/dolmetscher/profil/",
                     "/dolmetscher/bewerbung/", "/kontakt/aktion/beispiel/", "/account/delete/"]:
            with self.subTest(path=path):
                status, headers, _ = self.site.response(path, query="lang=ru")
                self.assertEqual((status, headers["Location"]), (302, "/?lang=ru"))
                self.assertEqual(self.site.response(path, "POST")[0], 405)
        # Kontakt führt weiter zum Kalender, ähnliche Namen bleiben unberührt.
        self.assertEqual(self.site.response("/kontakt/")[1]["Location"], "/#terminkalender")
        self.assertIsNone(self.site.response("/handbuch2/"))

    def test_error_pages_are_slim_and_bilingual(self):
        for status, title, russian in [(404, "Seite nicht gefunden", "Страница не найдена"),
                                       (500, "Kurz nicht erreichbar", "Временно недоступно")]:
            with self.subTest(status=status):
                code, headers, body = self.site.error_page(status)
                page = body.decode()
                self.assertEqual((code, headers["Content-Language"]), (status, "de"))
                self.assertIn(f"<h1 data-i18n=", page)
                self.assertIn(title, page)
                self.assertIn("default-src 'none'", headers["Content-Security-Policy"])
                # Keine Skripte, kein canonical; jede Adresse ist absolut, weil die Seite unter jedem Pfad erscheint.
                self.assertNotIn("<script", page)
                self.assertNotIn('rel="canonical"', page)
                self.assertNotRegex(page, r'(?:href|src)="(?![/?#])')
                self.assertLess(len(body), 4000)
                code, headers, body = self.site.error_page(status, query="lang=ru")
                page = body.decode()
                self.assertEqual(headers["Content-Language"], "ru")
                self.assertIn(russian, page)
                self.assertIn('<html lang="ru">', page)
                self.assertIn('href="/index.html?lang=ru"', page)
                self.assertIn('href="/impressum.html?lang=ru"', page)
                self.assertEqual(self.site.error_page(status, "HEAD")[2], b"")
        self.assertIn('href="/index.html?lang=ru#terminkalender"', self.site.error_page(404, query="lang=ru")[2].decode())
        # Unter eigener Adresse gibt es die Fehlerseiten nicht.
        for path in ["/404.html", "/500.html"]:
            self.assertIsNone(self.site.response(path))

    def test_old_booking_api_is_closed(self):
        for path in ["/api/events/", "/api/events/batch/"]:
            for method in ["GET", "POST", "HEAD"]:
                with self.subTest(path=path, method=method):
                    status, headers, body = self.site.response(path, method)
                    self.assertEqual(status, 404)
                    self.assertNotIn(b"Belegt", body)
                    self.assertIn("default-src 'none'", headers["Content-Security-Policy"])

    def test_security_txt_uses_only_the_configured_contact(self):
        path = "/.well-known/security.txt"
        with patch.dict("os.environ", {"SECURITY_CONTACT_EMAIL": "security@example.com"}):
            status, headers, body = self.site.response(path)
        self.assertEqual((status, headers["Content-Type"]), (200, "text/plain; charset=utf-8"))
        self.assertIn(b"Contact: mailto:security@example.com\n", body)
        self.assertIn(b"Canonical: https://languages.example.com" + path.encode(), body)
        self.assertRegex(body.decode(), r"Expires: \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ")
        with patch.dict("os.environ", {"SECURITY_CONTACT_EMAIL": ""}):
            self.assertEqual(self.site.response(path)[0], 404)

    def test_missing_build_files_fail_before_startup(self):
        with TemporaryDirectory() as directory:
            with self.assertRaises(FileNotFoundError):
                PreparationSite(directory)

    def test_only_one_portrait_and_preparation_status_remain(self):
        body = self.site.response("/")[2].decode()
        self.assertEqual(body.count('src="portrait.webp"'), 1)
        self.assertIn('id="eugen"', body)
        self.assertIn("Diese Website ist noch eine Vorschau. Ihre Anfrage ist deshalb unverbindlich.", body)
        # The request form lives in the calendar component, not in the page itself.
        self.assertNotIn("<form", body)

    def test_calendar_takes_non_binding_requests_on_the_same_origin_only(self):
        for language, note in {"de": "senden Sie eine unverbindliche Anfrage", "ru": "отправьте заявку без обязательств"}.items():
            with self.subTest(language=language):
                _, headers, body = self.site.response("/", query="lang=" + language)
                self.assertEqual(body.decode().count("<service-calendar>"), 1)
                self.assertIn(note, body.decode())
                self.assertIn("connect-src 'self';", headers["Content-Security-Policy"])

    def test_middleware_keeps_other_requests_in_existing_backend(self):
        from django.conf import settings
        if not settings.configured:
            settings.configure(DEFAULT_CHARSET="utf-8")
        from .middleware import PreparationMiddleware
        fallback = Mock(return_value=SimpleNamespace(status_code=200))
        with patch("service_preparation.middleware.PreparationSite", return_value=self.site):
            middleware = PreparationMiddleware(fallback)
        request = SimpleNamespace(path_info="/example-admin/", method="GET", META={}, build_absolute_uri=lambda _: "https://languages.example.com/")
        self.assertIs(middleware(request), fallback.return_value)
        fallback.assert_called_once_with(request)
        fallback.reset_mock()
        request.path_info = "/"
        self.assertEqual(middleware(request).status_code, 200)
        fallback.assert_not_called()
        # Calendar requests skip the existing backend; the calendar view checks them itself.
        request.path_info = "/api/calendar-request/"
        view = Mock(return_value=object())
        with patch.dict("sys.modules", {"service_calendar.views": SimpleNamespace(submit_request=view)}):
            self.assertIs(middleware(request), view.return_value)
        view.assert_called_once_with(request)
        fallback.assert_not_called()


    def test_metadata_and_translations_are_present_without_javascript(self):
        class Page(HTMLParser):
            def __init__(self):
                super().__init__()
                self.elements = []
            def handle_starttag(self, tag, attrs):
                self.elements.append((tag, dict(attrs)))
        for filename in ("index.html", "impressum.html", "datenschutz.html"):
            for language in ("de", "ru"):
                with self.subTest(page=filename, language=language):
                    status, headers, body = self.site.response("/" + filename, query="lang=" + language + "&tracking=ignored")
                    text = body.decode()
                    page = Page()
                    page.feed(text)
                    self.assertEqual(status, 200)
                    self.assertEqual(headers['Content-Language'], language)
                    self.assertIn('<html lang="' + language + '">', text)
                    self.assertNotIn('<!-- SERVICE_METADATA -->', text)
                    canonical = [attrs['href'] for tag, attrs in page.elements if tag == 'link' and attrs.get('rel') == 'canonical']
                    path = '/' if filename == 'index.html' else '/' + filename
                    expected = 'https://languages.example.com' + path + ('?lang=ru' if language == 'ru' else '')
                    self.assertEqual(canonical, [expected])
                    self.assertEqual(len([1 for tag, attrs in page.elements if tag == 'link' and attrs.get('rel') == 'alternate']), 3)
                    meta = {attrs.get('name', attrs.get('property')):attrs.get('content') for tag, attrs in page.elements if tag == 'meta'}
                    self.assertEqual(meta['og:url'], expected)
                    self.assertEqual(meta['description'], self.site.translations['seo'][filename][language]['description'])
                    self.assertEqual(meta['og:description'], meta['description'])
                    self.assertEqual(meta['robots'], 'noindex, nofollow')
                    self.assertIn('https://languages.example.com/', meta['og:image'])
                    if language == 'ru':
                        self.assertIn('Евгений Байрит', text)
                        self.assertNotIn('>Eugen<', text)
                        self.assertNotIn('Eugen Beirit', text)
                        if filename == 'index.html':
                            self.assertIn(self.site.translations['ru']['contactLead'], text)
                            self.assertIn(self.site.translations['ru']['origin1'], text)
                            self.assertNotIn('Ich komme ursprünglich', text)

    def test_information_sheet_names_the_site_in_both_languages(self):
        for language in ("de", "ru"):
            body = self.site.response("/infoblatt.html", query="lang=" + language)[2].decode()
            for text in ("languages.example.com</p>", "Eugen Beirit", "Евгений Байрит", "Vorschau, noch kein verbindliches Angebot"):
                self.assertIn(text, body)

    def test_portfolio_preview_mentions_no_prices(self):
        # While the site is only a portfolio, prices and costs must not appear at all.
        pattern = re.compile(r"\b(?:Preis\w*|Kosten\w*|Цен\w*|цен[аыуе]\w*|стоимост\w*)\b|€|EUR\b")
        for filename in ("index.html", "impressum.html", "datenschutz.html", "infoblatt.html"):
            for language in ("de", "ru"):
                with self.subTest(page=filename, language=language):
                    body = self.site.response("/" + filename, query="lang=" + language)[2].decode()
                    self.assertIsNone(pattern.search(body))
        script = (self.root / "release-content.js").read_text()
        self.assertIsNone(pattern.search(script))

    def test_pages_mention_no_postal_address(self):
        # Neither the home page nor the legal pages may name or announce a postal address.
        pattern = re.compile(r"Anschrift|Adresse|Straße|Postleitzahl|\bPLZ\b|адрес|улиц|почтов\w* индекс", re.I)
        for filename in ("index.html", "impressum.html", "datenschutz.html", "infoblatt.html"):
            for language in ("de", "ru"):
                with self.subTest(page=filename, language=language):
                    body = self.site.response("/" + filename, query="lang=" + language)[2].decode()
                    self.assertIsNone(pattern.search(body))

    def test_backend_error_pages_are_replaced_but_json_stays(self):
        from django.conf import settings
        if not settings.configured:
            settings.configure(DEFAULT_CHARSET="utf-8")
        from django.http import HttpResponse, JsonResponse
        from django.test import RequestFactory
        from .middleware import PreparationMiddleware
        factory = RequestFactory()
        old_page = '<html><script>window.PREFERRED_LANG = "de";</script>Route verworfen</html>'
        def middleware(backend):
            with patch("service_preparation.middleware.PreparationSite", return_value=self.site):
                return PreparationMiddleware(backend)
        with patch.dict("os.environ", {"SERVICE_PREPARATION_ORIGIN": "https://languages.example.com"}):
            for status in (404, 500):
                with self.subTest(status=status):
                    backend = lambda request, status=status: HttpResponse(old_page, status=status)
                    response = middleware(backend)(factory.get("/nicht-da/", {"lang": "ru"}))
                    self.assertEqual(response.status_code, status)
                    self.assertNotIn(b"Route verworfen", response.content)
                    self.assertNotIn(b"<script", response.content)
                    self.assertEqual(response["Content-Language"], "ru")
            api = middleware(lambda request: JsonResponse({"error": "missing"}, status=404))(factory.get("/api/x/"))
            self.assertEqual(api.content, b'{"error": "missing"}')
            found = middleware(lambda request: HttpResponse("ok"))(factory.get("/verwaltung/"))
            self.assertEqual(found.content, b"ok")

    def test_payment_providers_are_removed_from_backend_headers(self):
        from django.conf import settings
        if not settings.configured:
            settings.configure(DEFAULT_CHARSET="utf-8")
        from django.http import HttpResponse
        from .middleware import PaymentsDisabledMiddleware
        backend = HttpResponse(b"ok", headers={
            "Permissions-Policy": 'camera=(), payment=(self "https://www.paypal.com"), usb=()',
            "Content-Security-Policy-Report-Only": (
                "default-src 'self'; form-action 'self' https://www.paypal.com; "
                "img-src 'self' data: https://*.paypal.com https://*.paypalobjects.com; "
                "script-src 'self' https://www.paypal.com; frame-src https://www.paypal.com https://*.paypal.com"
            ),
        })
        response = PaymentsDisabledMiddleware(lambda request: backend)(object())
        self.assertEqual(response["Permissions-Policy"], "camera=(), payment=(), usb=()")
        self.assertEqual(response["Content-Security-Policy-Report-Only"],
            "default-src 'self'; form-action 'self'; img-src 'self' data:; script-src 'self'; frame-src 'none'")
        self.assertNotIn("paypal", str(response.headers).lower())
        # Neben unserer durchgesetzten CSP bleibt keine zweite, lockere Richtlinie stehen.
        both = PaymentsDisabledMiddleware(lambda request: HttpResponse(b"ok", headers={
            "Content-Security-Policy": "default-src 'none'; img-src 'self'",
            "Content-Security-Policy-Report-Only": "default-src 'self'; script-src 'self' 'unsafe-inline'",
        }))(object())
        self.assertEqual(both["Content-Security-Policy"], "default-src 'none'; img-src 'self'")
        self.assertNotIn("Content-Security-Policy-Report-Only", both)
        bare = PaymentsDisabledMiddleware(lambda request: HttpResponse(b"ok"))(object())
        self.assertEqual(bare["Permissions-Policy"], "payment=()")
        other = PaymentsDisabledMiddleware(lambda request: HttpResponse(b"ok", headers={"Permissions-Policy": "camera=()"}))(object())
        self.assertEqual(other["Permissions-Policy"], "camera=(), payment=()")

    def test_origins_cannot_be_urls_with_credentials_or_page_paths(self):
        for origin in ['javascript:alert(1)', 'https://user:password@example.com', 'https://example.com/subpage', 'https://example.com/?tracking=yes']:
            with self.subTest(origin=origin), self.assertRaises(ValueError):
                self.site.response('/', origin=origin)

    def test_invalid_or_excessive_language_queries_fall_back_to_german(self):
        for query in ['lang=unknown', 'lang=%22%3E%3Cscript%3E', '&'.join('x=1' for _ in range(60))]:
            self.assertEqual(self.site.response('/', query=query)[1]['Content-Language'], 'de')

    def test_sitemap_does_not_promote_unreleased_pages(self):
        status, headers, body = self.site.response('/sitemap.xml')
        self.assertEqual(status, 200)
        self.assertEqual(headers['X-Robots-Tag'], 'noindex, nofollow')
        self.assertNotIn(b'<loc>', body)
        robots = self.site.response('/robots.txt')[2]
        self.assertIn(b'Allow: /$', robots)
        self.assertIn(b'Allow: /favicon.svg', robots)
        self.assertIn(b'Disallow: /', robots)


if __name__ == "__main__":
    unittest.main()
