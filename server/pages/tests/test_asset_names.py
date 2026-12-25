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

    def test_legacy_housing_entries_redirect_and_normalize_without_changing_assets(self):
        for path in ("/static/portfolio/wohnungssuche", "/static/portfolio/wohnungssuche/", "/static/portfolio/wohnungssuche/index.html"):
            with self.subTest(path=path):
                response = self.client.get(path + "?source=portfolio")
                self.assertEqual(response.status_code, 301)
                self.assertEqual(response["Location"], "/wohnungssuche/?source=portfolio")
                self.assertEqual(canonical_portfolio_url(path + "?source=portfolio#login"), "/wohnungssuche/?source=portfolio#login")
        asset = "/static/portfolio/wohnungssuche/navigation.js"
        self.assertEqual(canonical_portfolio_url(asset), asset)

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
