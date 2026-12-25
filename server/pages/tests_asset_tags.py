from django.template import Context, Template
from django.test import SimpleTestCase

from pages.templatetags.asset_tags import asset_url, inline_asset, version_static_media


class AssetUrlTagTests(SimpleTestCase):
    def test_asset_url_appends_a_stable_version_query(self):
        first = asset_url("css/impressum.css")
        second = asset_url("css/impressum.css")

        self.assertEqual(first, second)
        self.assertIn("/static/", first)
        self.assertIn("?v=", first)
        self.assertNotIn("v=missing", first)

    def test_asset_url_renders_inside_templates(self):
        rendered = Template(
            "{% load asset_tags %}<script src=\"{% asset_url 'js/account.js' %}\"></script>"
        ).render(Context())

        self.assertIn('/static/', rendered)
        self.assertIn('?v=', rendered)

    def test_inline_asset_renders_static_file_contents(self):
        rendered = Template(
            "{% load asset_tags %}<style>{% inline_asset 'css/root.css' %}</style>"
        ).render(Context())

        self.assertIn("<style>", rendered)
        self.assertIn(":root", rendered)
        self.assertEqual(inline_asset("missing.css"), "")

    def test_inline_asset_versions_the_font_it_declares(self):
        css = inline_asset("css/inter-font.css")

        self.assertIn(asset_url("fonts/inter-latin-v1.woff2"), css)
        self.assertNotIn('url("/static/fonts/inter-latin-v1.woff2")', css)


class VersionStaticMediaTests(SimpleTestCase):
    def test_images_and_fonts_get_the_same_version_as_asset_url(self):
        html = (
            '<img src="/static/images/mein-jahr-2026-768.webp" '
            'srcset="/static/images/mein-jahr-2026-480.webp 480w, /static/images/mein-jahr-2026-768.webp 768w">'
            '<style>src:url("/static/fonts/inter-latin-v1.woff2")</style>'
        )

        versioned = version_static_media(html)

        self.assertIn(f'src="{asset_url("images/mein-jahr-2026-768.webp")}"', versioned)
        self.assertIn(f'{asset_url("images/mein-jahr-2026-480.webp")} 480w', versioned)
        self.assertIn(f'url("{asset_url("fonts/inter-latin-v1.woff2")}")', versioned)

    def test_other_addresses_stay_unchanged(self):
        # Fehlende Dateien, Skripte, schon versionierte und fremde Adressen bekommen keine Version.
        for html in (
            '<img src="/static/images/fictional-missing.webp">',
            '<script src="/static/js/account.js"></script>',
            '<img src="/static/images/mein-jahr-2026-768.webp?v=1">',
            '<meta content="https://portfolio.example.com/static/images/mein-jahr-2026-768.webp">',
            '<img src="/static/images/../images/mein-jahr-2026-768.webp">',
        ):
            with self.subTest(html=html):
                self.assertEqual(version_static_media(html), html)
