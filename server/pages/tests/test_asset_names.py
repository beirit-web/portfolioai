from django.contrib.staticfiles import finders
from django.test import SimpleTestCase, override_settings

from config.asset_redirects import ASSET_RENAMES, canonical_portfolio_url


@override_settings(LOGIN_REQUIRED=False)
class PortfolioAssetNameTests(SimpleTestCase):
    def test_removed_grade_calculator_pages_lead_to_the_projects(self):
        for path in ("/static/portfolio/notenrechner/", "/static/portfolio/notenrechner/index.html",
                     "/static/portfolio/test-main/index.html", "/projekte/notenrechner", "/projekte/notenrechner/"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 301)
                self.assertEqual(response["Location"], "/projekte")
        self.assertIsNone(finders.find("portfolio/notenrechner/index.html"))

    def test_removed_projects_lead_to_the_projects(self):
        for path in (
            "/shop/", "/shop", "/shop/produkt/beispiel/", "/static/portfolio/online-shop/index.html",
            "/wohnungssuche/", "/wohnungssuche", "/wohnungssuche/login", "/wohnungssuche/dashboard/",
            "/static/portfolio/wohnungssuche/index.html", "/dashboard", "/apartments",
            "/static/portfolio/trainer-max/", "/static/portfolio/trainer-max/index.html", "/static/portfolio/trainer-max/de.html",
            "/projekte/online-shop", "/projekte/wohnungssuche-bodensee/", "/projekte/trainer-max", "/referenzen/trainer-max/",
        ):
            with self.subTest(path=path):
                response = self.client.get(path + "?source=portfolio")
                self.assertEqual(response.status_code, 301)
                self.assertEqual(response["Location"], "/projekte")
        # Die früheren Schnittstellen nehmen nichts mehr an.
        for path in ("/api/shop/", "/wohnungssuche-api/token-auth/", "/wohnungssuche-api/register/"):
            with self.subTest(path=path):
                self.assertEqual(self.client.post(path).status_code, 404)
        self.assertEqual(self.client.post("/shop/checkout/").status_code, 405)

    def test_renamed_images_keep_legacy_links(self):
        for old, new in ASSET_RENAMES.items():
            with self.subTest(old=old):
                response = self.client.get("/static/" + old)
                self.assertEqual(response.status_code, 301)
                self.assertEqual(response["Location"], "/static/" + new)
                self.assertIsNotNone(finders.find(new))

    def test_url_normalization_preserves_suffixes_and_custom_urls(self):
        self.assertEqual(
            canonical_portfolio_url("/static/images/aktueles-logo.png?v=2#logo"),
            "/static/images/beirit-web-logo.png?v=2#logo",
        )
        for url in ("https://demo.example.invalid/static/images/aktueles-logo.png", "/media/projects/custom.webp", ""):
            self.assertEqual(canonical_portfolio_url(url), url)
