from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from apply_service_preparation import apply_preparation, MARKER, PAYMENTS_MARKER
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

    def test_context_contains_only_explicit_public_and_runtime_files(self):
        with TemporaryDirectory() as directory:
            root = Path(directory) / "build"
            prepare_context(root)
            files = {str(path.relative_to(root)) for path in root.rglob('*') if path.is_file()}
            self.assertEqual(files, {
                '.dockerignore', 'Dockerfile', 'apply_service_preparation.py', 'verify_service_image.py',
                'public/index.html', 'public/impressum.html', 'public/datenschutz.html',
                'public/styles.css', 'public/translations.js', 'public/translations-data.js',
                'public/favicon.svg', 'public/favicon.ico', 'public/favicon-96.png', 'public/apple-touch-icon.png', 'public/release-content.js', 'public/portrait.webp',
                'service_preparation/__init__.py', 'service_preparation/site.py',
                'service_preparation/middleware.py', 'service_preparation/seo.py', 'service_preparation/tests.py',
            })
            with self.assertRaises(FileExistsError):
                prepare_context(root)


if __name__ == '__main__':
    unittest.main()
