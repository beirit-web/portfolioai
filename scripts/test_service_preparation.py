from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from apply_service_preparation import (
    ADMIN_STYLES, MARKER, PAGE_STYLES, PAYMENTS_MARKER, SHARED_STYLES, STYLE_LINKS,
    apply_preparation, drop_inline_scripts, enable_phone_administration, list_calendar_requests, move_admin_styles,
    show_service_overview, style_link,
)
from prepare_service_preparation_context import prepare_context


class ServicePreparationDeploymentTests(unittest.TestCase):
    def test_installer_is_repeatable_and_keeps_existing_configuration(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "config").mkdir()
            settings = root / "config/settings.py"
            original = 'MIDDLEWARE = ["django.contrib.auth.middleware.AuthenticationMiddleware", "config.middleware.LoginRequiredMiddleware"]\nDATABASES = {"example": "untouched"}\n'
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
                'django.contrib.auth.middleware.AuthenticationMiddleware',
                'service_calendar.anmeldesperre.BekanntesGeraetMiddleware',
                'service_calendar.zweifaktor.ZweiFaktorMiddleware',
                'service_preparation.middleware.PreparationMiddleware',
                'config.middleware.LoginRequiredMiddleware',
            ])
            self.assertEqual(namespace['DATABASES'], {'example': 'untouched'})
            # Die CSP gilt durchgesetzt, Skripte nur als Dateien, ohne Zahlungsanbieter.
            self.assertIs(namespace['CONTENT_SECURITY_POLICY_ENFORCE'], True)
            policy = namespace['CONTENT_SECURITY_POLICY']
            self.assertIn("script-src 'self';", policy)
            self.assertIn("script-src-attr 'none'", policy)
            self.assertIn("object-src 'none'", policy)
            self.assertNotIn("paypal", policy)
            self.assertNotIn("'unsafe-inline'", policy)
            self.assertIn("style-src 'self';", policy)

    def test_image_with_pages_already_installed_also_disables_payments(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "config").mkdir()
            settings = root / "config/settings.py"
            settings.write_text('MIDDLEWARE = ["django.contrib.auth.middleware.AuthenticationMiddleware", "config.middleware.LoginRequiredMiddleware"]\n')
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
                'MIDDLEWARE = ["django.contrib.auth.middleware.AuthenticationMiddleware", "config.middleware.LoginRequiredMiddleware"]\n'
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
            **{f"service_preparation/{name}": f"/* {name} */\n" for name in (*ADMIN_STYLES, *SHARED_STYLES, *PAGE_STYLES)},
            "service_preparation/admin-theme.js": "// theme\n",
            "service_preparation/admin-pages.js": "// pages\n",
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
            places = [page.index(f"css/{name}") for name in ADMIN_STYLES]
            self.assertEqual([page.count(f"css/{name}") for name in ADMIN_STYLES], [1] * len(ADMIN_STYLES))
            self.assertEqual(places, sorted(places))
            self.assertGreater(places[0], page.index("</style>"))
            self.assertEqual(page.count("js/admin-theme.js"), 1)
            self.assertGreater(page.index("js/admin-theme.js"), places[-1])
            self.assertEqual((root / "assets/js/admin-theme.js").read_text(), "// theme\n")
            self.assertEqual(page.count("js/admin-password.js"), 1)
            self.assertGreater(page.index("js/admin-password.js"), page.index("js/admin-theme.js"))
            self.assertEqual(page.count("js/admin-pages.js"), 1)
            self.assertEqual((root / "assets/js/admin-pages.js").read_text(), "// pages\n")
            self.assertEqual((root / "assets/js/admin-password.js").read_text(), "// password\n")
            self.assertIn("{% block branding %}Beispiel{% endblock %}", page)
            self.assertNotIn("user-scalable", first["templates/admin/base.html"])
            styles = first["assets/css/admin-explorer.css"]
            self.assertEqual(styles.split(), "a { color: red; } b { color: blue; }".split())
            for name in (*ADMIN_STYLES, *SHARED_STYLES, *PAGE_STYLES):
                self.assertEqual((root / "assets/css" / name).read_text(), f"/* {name} */\n")
            # Das Passwort-Auge bringt seine Gestaltung als Datei mit, vor seinem Skript.
            self.assertEqual(page.count("css/admin-password.css"), 1)
            self.assertLess(page.index("css/admin-password.css"), page.index("js/admin-password.js"))
            for name in (*SHARED_STYLES[1:], *PAGE_STYLES):
                self.assertNotIn(f"css/{name}", page)
            # A later overlay only refreshes the styles.
            (root / "service_preparation/admin-light.css").write_text("/* newer */\n")
            enable_phone_administration(root)
            self.assertEqual((root / "templates/admin/base_site.html").read_text(), page)
            self.assertEqual((root / "assets/css/admin-light.css").read_text(), "/* newer */\n")

    def test_admin_style_block_becomes_a_file_in_the_same_place(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            self.write_administration(root)
            enable_phone_administration(root)
            before = (root / "templates/admin/base_site.html").read_text()
            move_admin_styles(root)
            page = (root / "templates/admin/base_site.html").read_text()
            move_admin_styles(root)
            self.assertEqual((root / "templates/admin/base_site.html").read_text(), page)
            self.assertNotIn("<style", page)
            self.assertEqual((root / "assets/css/admin-base.css").read_text(), "    body { color: green; }\n")
            # Dieselbe Stelle in der Kaskade: vor den eigenen Admin-Styles.
            self.assertLess(page.index("css/admin-base.css"), page.index(f"css/{ADMIN_STYLES[0]}"))
            prefix = before[:before.index("  <style>")]
            self.assertTrue(page.startswith(prefix + "  <link rel=\"stylesheet\" href=\"{% asset_url 'css/admin-base.css' %}\">\n"))
            # Ein zweiter Style-Block bricht ab und lässt das Template unverändert.
            page_file = root / "templates/admin/base_site.html"
            page_file.write_text("  <style>\n  a{}\n  </style>\n<style>b{}</style>\n")
            with self.assertRaises(ValueError):
                move_admin_styles(root)
            self.assertEqual(page_file.read_text(), "  <style>\n  a{}\n  </style>\n<style>b{}</style>\n")

    def test_image_with_the_former_single_stylesheet_gets_the_split_styles(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            self.write_administration(root)
            enable_phone_administration(root)
            name = root / "templates/admin/base_site.html"
            current = name.read_text()
            former = root / "assets/css/admin-mobile.css"
            former.write_text("/* former */\n")
            name.write_text(current.replace(STYLE_LINKS, style_link("admin-mobile.css")))
            enable_phone_administration(root)
            self.assertEqual(name.read_text(), current)
            self.assertFalse(former.exists())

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
            self.assertEqual(text.count("# Managed closed days navigation"), 1)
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

    def test_start_page_tree_script_leaves_the_template(self):
        index = (
            '{% block extrahead %}\n  {{ block.super }}\n  <script>\n    document.addEventListener("DOMContentLoaded", () => {\n'
            '      document.querySelectorAll("[data-tree-summary]").forEach((summary) => {});\n    });\n  </script>\n'
            '{% endblock %}\n'
        )
        with TemporaryDirectory() as directory:
            root = Path(directory)
            page = root / "templates/admin/index.html"
            page.parent.mkdir(parents=True)
            page.write_text(index)
            drop_inline_scripts(root)
            once = page.read_text()
            drop_inline_scripts(root)
            self.assertEqual(page.read_text(), once)
            self.assertEqual(once, '{% block extrahead %}\n  {{ block.super }}\n{% endblock %}\n')
            # Ein unbekanntes Inline-Skript bricht ab und lässt das Template unverändert.
            page.write_text("<script>alert(1)</script>\n")
            with self.assertRaises(ValueError):
                drop_inline_scripts(root)
            self.assertEqual(page.read_text(), "<script>alert(1)</script>\n")
        self.assertIn("data-tree-summary", (Path(__file__).parents[1] / "server/service_preparation/admin-pages.js").read_text())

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
                'public/index.html', 'public/impressum.html', 'public/infoblatt.html', 'public/datenschutz.html',
                'public/styles.css', 'public/translations.js', 'public/translations-data.js',
                'public/favicon.svg', 'public/favicon.ico', 'public/favicon-96.png', 'public/apple-touch-icon.png', 'public/release-content.js', 'public/page.js', 'public/snow.js', 'public/christmas-garland.svg', 'public/christmas-lights-1.svg', 'public/christmas-lights-2.svg', 'public/christmas-hat.svg', 'public/service-calendar.js', 'public/service-calendar.css', 'public/portrait.webp',
                'public/404.html', 'public/500.html',
                'service_preparation/__init__.py', 'service_preparation/site.py',
                'service_preparation/middleware.py', 'service_preparation/seo.py', 'service_preparation/tests.py',
                *(f'service_preparation/{name}' for name in ADMIN_STYLES), 'service_preparation/admin-theme.js', 'service_preparation/admin-pages.js',
                'service_preparation/admin-password.js', 'service_preparation/admin-password.css',
                'service_preparation/admin-reply.css', 'service_preparation/admin-zweifaktor.css',
                'service_preparation/admin-calendar.css', 'service_preparation/konto.css',
                'service_preparation/templates/base_public.html',
                *(f'service_preparation/templates/registration/password_reset_{name}.html'
                  for name in ('form', 'done', 'confirm', 'complete', 'invalid')),
                'service_calendar/templates/emails/notice.html', 'service_calendar/templates/emails/reply.html', 'service_calendar/templates/emails/reply_card.html',
                'service_calendar/templates/admin/reply_form.html',
                'service_calendar/templates/admin/service_calendar/calendar.html',
                'service_calendar/templates/admin/zweifaktor/einrichten.html',
                'service_calendar/templates/admin/zweifaktor/pruefen.html',
                'service_calendar/templates/admin/zweifaktor/stil.html',
            })
            self.assertLessEqual(calendar_files, files)
            with self.assertRaises(FileExistsError):
                prepare_context(root)


if __name__ == '__main__':
    unittest.main()


class ServiceImagePackageTests(unittest.TestCase):
    def test_overlay_installs_the_locked_package_versions(self):
        # Das Basis-Image bringt veraltete Pakete mit; das Overlay hebt sie auf den Stand der Sperrdatei.
        repository = Path(__file__).resolve().parents[1]
        locked = dict(
            line.lower().split("==") for line in (repository / "server/requirements.lock").read_text().splitlines()
            if "==" in line)
        dockerfile = (repository / "scripts/service-preparation.Dockerfile").read_text()
        for package, argument in (("django", "DJANGO_VERSION"), ("pillow", "PILLOW_VERSION"),
                                  ("sqlparse", "SQLPARSE_VERSION")):
            with self.subTest(package=package):
                self.assertIn(f"ARG {argument}={locked[package]}\n", dockerfile)


class LoginLockConfigurationTests(unittest.TestCase):
    def test_lockout_replaces_only_the_password_backend(self):
        from apply_service_preparation import LOGIN_LOCK_CONFIGURATION
        locked = "service_calendar.anmeldesperre.AnmeldeSperre"
        for existing, expected in (
                ({}, [locked]),
                ({"AUTHENTICATION_BACKENDS": ["example.Backend", "django.contrib.auth.backends.ModelBackend"]},
                 ["example.Backend", locked])):
            with self.subTest(existing=existing):
                namespace = dict(existing)
                exec(LOGIN_LOCK_CONFIGURATION, namespace)
                exec(LOGIN_LOCK_CONFIGURATION, namespace)  # zweimal angewendet ändert nichts mehr
                self.assertEqual(namespace["AUTHENTICATION_BACKENDS"], expected)


    def test_two_factor_middleware_follows_authentication(self):
        from apply_service_preparation import TWO_FACTOR_CONFIGURATION
        namespace = {"MIDDLEWARE": ["django.contrib.sessions.middleware.SessionMiddleware",
                                    "django.contrib.auth.middleware.AuthenticationMiddleware",
                                    "django.contrib.messages.middleware.MessageMiddleware"]}
        exec(TWO_FACTOR_CONFIGURATION, namespace)
        exec(TWO_FACTOR_CONFIGURATION, namespace)  # zweimal angewendet ändert nichts mehr
        self.assertEqual(namespace["MIDDLEWARE"], [
            "django.contrib.sessions.middleware.SessionMiddleware",
            "django.contrib.auth.middleware.AuthenticationMiddleware",
            "service_calendar.anmeldesperre.BekanntesGeraetMiddleware",
            "service_calendar.zweifaktor.ZweiFaktorMiddleware",
            "django.contrib.messages.middleware.MessageMiddleware"])


class LeftoverTests(unittest.TestCase):
    def test_the_base_image_leftovers_go_and_the_start_stays(self):
        from apply_service_preparation import LEFTOVERS, remove_leftovers
        from verify_service_image import check_leftovers
        with TemporaryDirectory() as directory:
            root = Path(directory)
            for name in LEFTOVERS:
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                if "." in path.name and path.name not in (".agents",):
                    path.write_text("Beispiel")
                else:
                    (path / "inhalt.md").parent.mkdir(parents=True, exist_ok=True)
                    (path / "inhalt.md").write_text("Beispiel")
            for name in ("bin/entrypoint.sh", "LICENSE", "manage.py"):
                (root / name).write_text("Beispiel")
            with self.assertRaises(AssertionError):
                check_leftovers(root)
            remove_leftovers(root)
            remove_leftovers(root)  # Ein zweiter Lauf findet nichts mehr und scheitert nicht.
            check_leftovers(root)
            files = {str(path.relative_to(root)) for path in root.rglob("*") if path.is_file()}
            self.assertEqual(files, {"bin/entrypoint.sh", "LICENSE", "manage.py"})


class OldAssetsTests(unittest.TestCase):
    def write_image(self, root):
        from apply_service_preparation import KEPT_ASSETS
        old = ("assets/css/home-platform.css", "assets/images/alt.png", "assets/portfolio/online-shop/index.html",
               "staticfiles/js/main.0123456789ab.js", "hint.css-2.7.0/hint.min.css")
        for name in (*(f"assets/{name}" for name in KEPT_ASSETS), *old, "media/dokument.txt"):
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("Beispiel")
        (root / "config").mkdir()
        (root / "config/settings.py").write_text(
            'STATICFILES_DIRS = [\n    BASE_DIR / "assets",\n    BASE_DIR / "hint.css-2.7.0",\n]\n')

    def test_only_the_admin_assets_stay(self):
        from apply_service_preparation import KEPT_ASSETS, remove_old_assets
        with TemporaryDirectory() as directory:
            root = Path(directory)
            self.write_image(root)
            remove_old_assets(root)
            remove_old_assets(root)  # Ein zweiter Lauf ändert nichts mehr.
            files = {path.relative_to(root).as_posix() for path in root.rglob("*") if path.is_file()}
            self.assertEqual(files, {*(f"assets/{name}" for name in KEPT_ASSETS), "config/settings.py", "media/dokument.txt"})
            self.assertFalse((root / "assets/portfolio").exists())
            self.assertEqual((root / "config/settings.py").read_text(), 'STATICFILES_DIRS = [\n    BASE_DIR / "assets",\n]\n')

    def test_nothing_is_removed_when_an_admin_file_is_missing(self):
        from apply_service_preparation import remove_old_assets
        with TemporaryDirectory() as directory:
            root = Path(directory)
            self.write_image(root)
            (root / "assets/css/main.css").unlink()
            with self.assertRaises(ValueError):
                remove_old_assets(root)
            self.assertTrue((root / "assets/images/alt.png").is_file())

    def test_a_missing_admin_reference_stops_the_build(self):
        from verify_service_image import check_admin_references
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "templates/admin").mkdir(parents=True)
            (root / "pages").mkdir()
            (root / "pages/admin.py").write_text("")
            (root / "templates/admin/index.html").write_text("{% static 'js/fehlt.js' %}")
            check_admin_references(root, lambda name: "/code/" + name)
            with self.assertRaises(AssertionError):
                check_admin_references(root, lambda name: None)
