from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from apply_service_preparation import (
    apply_preparation, enable_phone_administration, list_calendar_requests, show_service_overview, MARKER, PAYMENTS_MARKER,
)
from prepare_service_preparation_context import prepare_context


class ServicePreparationDeploymentTests(unittest.TestCase):
    def test_installer_is_repeatable_and_keeps_existing_configuration(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "config").mkdir()
            settings = root / "config/settings.py"
            original = 'MIDDLEWARE = ["config.middleware.LoginRequiredMiddleware"]\nDATABASES = {"example": "untouched"}\n'
            settings.write_text(original)
            apply_preparation(root)
            first = settings.read_text()
            apply_preparation(root)
            self.assertEqual(settings.read_text(), first)
            self.assertTrue(first.startswith(original))
            self.assertEqual(first.count(MARKER), 1)
            self.assertEqual(first.count(PAYMENTS_MARKER), 1)
            namespace = {}
            exec(first, namespace)
            self.assertEqual(namespace['MIDDLEWARE'], [
                'service_preparation.middleware.PaymentsDisabledMiddleware',
                'service_preparation.middleware.PreparationMiddleware',
                'config.middleware.LoginRequiredMiddleware',
            ])
            self.assertEqual(namespace['DATABASES'], {'example': 'untouched'})

    def test_image_with_pages_already_installed_also_disables_payments(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "config").mkdir()
            settings = root / "config/settings.py"
            settings.write_text('MIDDLEWARE = ["config.middleware.LoginRequiredMiddleware"]\n')
            apply_preparation(root)
            earlier_overlay = settings.read_text().split(PAYMENTS_MARKER)[0].rstrip() + "\n"
            settings.write_text(earlier_overlay)
            apply_preparation(root)
            content = settings.read_text()
            self.assertTrue(content.startswith(earlier_overlay))
            self.assertEqual(content.count(MARKER), 1)
            self.assertEqual(content.count(PAYMENTS_MARKER), 1)
            namespace = {}
            exec(content, namespace)
            self.assertEqual(namespace['MIDDLEWARE'][0], 'service_preparation.middleware.PaymentsDisabledMiddleware')

    def test_old_static_storage_setting_is_replaced_once(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "config").mkdir()
            settings = root / "config/settings.py"
            settings.write_text(
                'MIDDLEWARE = ["config.middleware.LoginRequiredMiddleware"]\n'
                'STATICFILES_STORAGE = "example.storage.Hashed"\nSTATIC_URL = "/static/"\n')
            apply_preparation(root)
            first = settings.read_text()
            apply_preparation(root)
            self.assertEqual(settings.read_text(), first)
            namespace = {}
            exec(first, namespace)
            self.assertNotIn("STATICFILES_STORAGE", namespace)
            self.assertEqual(namespace["STORAGES"]["staticfiles"], {"BACKEND": "example.storage.Hashed"})
            self.assertEqual(namespace["STATIC_URL"], "/static/")

    def test_unknown_backend_configuration_is_not_modified(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "config").mkdir()
            settings = root / "config/settings.py"
            settings.write_text('MIDDLEWARE = []\n')
            with self.assertRaises(ValueError):
                apply_preparation(root)
            self.assertEqual(settings.read_text(), 'MIDDLEWARE = []\n')

    def write_administration(self, root):
        files = {
            "templates/admin/base_site.html": """{% block extrastyle %}
  <style>
    body { color: green; }
  </style>
{% endblock %}

{% block admin_device_lock %}
  <section class="admin-device-lock"><p>Nur Desktop</p></section>
{% endblock %}

{% block branding %}Beispiel{% endblock %}
""",
            "templates/admin/base.html": '<meta name="viewport" content="user-scalable=no, width=device-width, '
                                         'initial-scale=1.0, maximum-scale=1.0">\n',
            "assets/css/admin-explorer.css": """a { color: red; }

@media (max-width: 820px) {
  body.admin-home-style #container {
    display: none;
  }

  body.admin-home-style .admin-device-lock {
    display: flex;
  }
}

b { color: blue; }
""",
            "service_preparation/admin-mobile.css": "/* phone */\n",
            "service_preparation/admin-theme.js": "// theme\n",
            "service_preparation/admin-password.js": "// password\n",
        }
        for name, content in files.items():
            (root / name).parent.mkdir(parents=True, exist_ok=True)
            (root / name).write_text(content)
        return files

    def test_phone_layout_replaces_the_device_lock_once(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            files = self.write_administration(root)
            enable_phone_administration(root)
            first = {name: (root / name).read_text() for name in files}
            page = first["templates/admin/base_site.html"]
            self.assertNotIn("device-lock", page)
            self.assertEqual(page.count("css/admin-mobile.css"), 1)
            self.assertGreater(page.index("css/admin-mobile.css"), page.index("</style>"))
            self.assertEqual(page.count("js/admin-theme.js"), 1)
            self.assertGreater(page.index("js/admin-theme.js"), page.index("css/admin-mobile.css"))
            self.assertEqual((root / "assets/js/admin-theme.js").read_text(), "// theme\n")
            self.assertEqual(page.count("js/admin-password.js"), 1)
            self.assertGreater(page.index("js/admin-password.js"), page.index("js/admin-theme.js"))
            self.assertEqual((root / "assets/js/admin-password.js").read_text(), "// password\n")
            self.assertIn("{% block branding %}Beispiel{% endblock %}", page)
            self.assertNotIn("user-scalable", first["templates/admin/base.html"])
            styles = first["assets/css/admin-explorer.css"]
            self.assertEqual(styles.split(), "a { color: red; } b { color: blue; }".split())
            self.assertEqual((root / "assets/css/admin-mobile.css").read_text(), "/* phone */\n")
            # A later overlay only refreshes the styles.
            (root / "service_preparation/admin-mobile.css").write_text("/* newer */\n")
            enable_phone_administration(root)
            self.assertEqual((root / "templates/admin/base_site.html").read_text(), page)
            self.assertEqual((root / "assets/css/admin-mobile.css").read_text(), "/* newer */\n")

    def test_unknown_administration_is_not_modified(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            files = self.write_administration(root)
            (root / "assets/css/admin-explorer.css").write_text("a { color: red; }\n")
            with self.assertRaises(ValueError):
                enable_phone_administration(root)
            name = "templates/admin/base_site.html"
            self.assertEqual((root / name).read_text(), files[name])

    def test_dashboard_gets_each_navigation_block_once(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            dashboard = root / "pages/templatetags/admin_dashboard.py"
            dashboard.parent.mkdir(parents=True)
            # An image built before the archive label already has the requests block.
            dashboard.write_text('MODEL_CONFIG = {"pages.appointment": {"section": "scheduling", '
                                 '"subsection": "appointments", "subsection_label": "Terminplanung", '
                                 '"subsection_summary": "", "entry_summary": ""}}\n')
            list_calendar_requests(root)
            list_calendar_requests(root)
            text = dashboard.read_text()
            self.assertEqual(text.count("# Managed calendar request navigation"), 1)
            self.assertEqual(text.count("# Managed legacy booking navigation"), 1)
            namespace = {}
            exec(text, namespace)
            legacy = namespace["MODEL_CONFIG"]["pages.appointment"]
            self.assertEqual(legacy["section"], "scheduling")
            self.assertEqual(legacy["subsection_label"], "Altes Buchungssystem")

    def test_start_page_shows_the_overview_once(self):
        index = (
            "{% extends \"admin/base_site.html\" %}\n{% load i18n log admin_dashboard %}\n"
            '<section class="admin-explorer-hero">\n  <h1>Hierarchische Verwaltungsstruktur</h1>\n</section>\n'
            '<div class="admin-tree-quicklinks">\n  <a href="#">Neue Bewerbungen</a>\n</div>\n'
        )
        with TemporaryDirectory() as directory:
            root = Path(directory)
            page = root / "templates/admin/index.html"
            page.parent.mkdir(parents=True)
            page.write_text(index)
            show_service_overview(root)
            once = page.read_text()
            show_service_overview(root)
            self.assertEqual(page.read_text(), once)
            self.assertIn("{% load i18n log admin_dashboard service_overview %}", once)
            self.assertEqual(once.count("{% service_overview %}"), 1)
            self.assertEqual(once.count("{% service_quicklinks %}"), 1)
            self.assertNotIn("Hierarchische Verwaltungsstruktur", once)
            self.assertNotIn("Neue Bewerbungen", once)
            # An unknown start page is left untouched.
            page.write_text("{% load i18n %}\n")
            with self.assertRaises(ValueError):
                show_service_overview(root)
            self.assertEqual(page.read_text(), "{% load i18n %}\n")

    def test_context_contains_only_explicit_public_and_runtime_files(self):
        with TemporaryDirectory() as directory:
            root = Path(directory) / "build"
            prepare_context(root)
            files = {str(path.relative_to(root)) for path in root.rglob('*') if path.is_file()}
            # The calendar app goes in with its Python code, migrations, its calendar page and the shared reply templates.
            calendar = Path(__file__).resolve().parents[1] / 'server/service_calendar'
            calendar_files = {f'service_calendar/{path.relative_to(calendar)}' for path in calendar.rglob('*.py')}
            self.assertIn('service_calendar/migrations/0002_calendarrequest.py', calendar_files)
            self.assertEqual(files - calendar_files, {
                '.dockerignore', 'Dockerfile', 'apply_service_preparation.py', 'verify_service_image.py',
                'public/index.html', 'public/impressum.html', 'public/datenschutz.html',
                'public/styles.css', 'public/translations.js', 'public/translations-data.js',
                'public/favicon.svg', 'public/favicon.ico', 'public/favicon-96.png', 'public/apple-touch-icon.png', 'public/release-content.js', 'public/page.js', 'public/service-calendar.js', 'public/service-calendar.css', 'public/portrait.webp',
                'service_preparation/__init__.py', 'service_preparation/site.py',
                'service_preparation/middleware.py', 'service_preparation/seo.py', 'service_preparation/tests.py',
                'service_preparation/admin-mobile.css', 'service_preparation/admin-theme.js',
                'service_preparation/admin-password.js',
                'service_calendar/templates/emails/reply.html', 'service_calendar/templates/emails/reply_card.html',
                'service_calendar/templates/admin/reply_form.html',
                'service_calendar/templates/admin/service_calendar/calendar.html',
            })
            self.assertLessEqual(calendar_files, files)
            with self.assertRaises(FileExistsError):
                prepare_context(root)


if __name__ == '__main__':
    unittest.main()
