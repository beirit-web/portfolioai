"""Boundary checks for public files and preservation of the existing backend."""

from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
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
                self.assertEqual(body, (self.root / filename).read_bytes())
                self.assertEqual(headers["X-Robots-Tag"], "noindex, nofollow")
                self.assertIn("form-action 'none'", headers["Content-Security-Policy"])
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
        self.assertEqual(self.site.response("/termin/")[1]["Location"], "/#launch-title")

    def test_missing_build_files_fail_before_startup(self):
        with TemporaryDirectory() as directory:
            with self.assertRaises(FileNotFoundError):
                PreparationSite(directory)

    def test_only_one_portrait_and_preparation_status_remain(self):
        body = self.site.response("/")[2].decode()
        self.assertEqual(body.count('src="portrait.webp"'), 1)
        self.assertIn('id="eugen"', body)
        self.assertIn("Buchungen sind noch nicht möglich", body)
        self.assertNotIn("<form", body)

    def test_middleware_keeps_other_requests_in_existing_backend(self):
        from django.conf import settings
        if not settings.configured:
            settings.configure(DEFAULT_CHARSET="utf-8")
        from .middleware import PreparationMiddleware
        fallback = Mock(return_value=object())
        with patch("service_preparation.middleware.PreparationSite", return_value=self.site):
            middleware = PreparationMiddleware(fallback)
        request = SimpleNamespace(path_info="/example-admin/", method="GET", META={})
        self.assertIs(middleware(request), fallback.return_value)
        fallback.assert_called_once_with(request)
        fallback.reset_mock()
        request.path_info = "/"
        self.assertEqual(middleware(request).status_code, 200)
        fallback.assert_not_called()


if __name__ == "__main__":
    unittest.main()
