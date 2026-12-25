from django.test import SimpleTestCase, override_settings

from config.asset_redirects import ASSET_RENAMES, canonical_portfolio_url


@override_settings(LOGIN_REQUIRED=False)
class PortfolioAssetCompatibilityTests(SimpleTestCase):
    query = "v=2&name=a%2Bb&name=x&empty="

    def test_image_aliases_keep_raw_query(self):
        for old, new in ASSET_RENAMES.items():
            with self.subTest(old=old):
                response = self.client.get(f"/static/{old}?{self.query}")
                self.assertEqual(response.status_code, 301)
                self.assertEqual(response["Location"], f"/static/{new}?{self.query}")

    def test_canonical_urls_preserve_query_and_fragment_exactly(self):
        for old, new in (
            ("/static/images/aktueles-logo.png", "/static/images/beirit-web-logo.png"),
        ):
            for suffix in ("?", "#", "?#", f"?{self.query}#part%23two", "#section?source=legacy"):
                with self.subTest(old=old, suffix=suffix):
                    self.assertEqual(canonical_portfolio_url(old + suffix), new + suffix)

    def test_custom_urls_are_returned_without_normalization(self):
        for value in (
            "/static/images/custom.svg?",
            "/static/images/custom.svg?v=2#",
            "/static/portfolio/test-main-custom/app.js?",
            "https://demo.example.invalid/static/portfolio/test-main/app.js?",
            "/media/projects/custom.svg?v=2#",
            "",
            None,
        ):
            with self.subTest(value=value):
                self.assertEqual(canonical_portfolio_url(value), value)
