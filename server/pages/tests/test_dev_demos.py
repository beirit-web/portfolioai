import json
from pathlib import Path
from tempfile import TemporaryDirectory

from django.test import SimpleTestCase

from config.dev_demos import language_services_destination


class LocalDemoDestinationTests(SimpleTestCase):
    def test_development_server_loads_the_saved_destination(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "local-demo-links.json"
            path.write_text(json.dumps({"language_services": "https://languages.example.com/"}))
            self.assertEqual(
                language_services_destination(None, development_server=True, runtime_file=path),
                "https://languages.example.com/",
            )

    def test_explicit_settings_and_other_commands_never_read_local_file(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "local-demo-links.json"
            path.write_text("invalid JSON must not affect these settings")
            for configured, development, expected in (
                (None, False, ""),
                ("", True, ""),
                (" https://override.example.com/ ", True, "https://override.example.com/"),
            ):
                with self.subTest(configured=configured, development=development):
                    self.assertEqual(
                        language_services_destination(configured, development_server=development, runtime_file=path),
                        expected,
                    )

    def test_missing_file_leaves_demo_unconfigured(self):
        with TemporaryDirectory() as directory:
            self.assertEqual(language_services_destination(
                None, development_server=True, runtime_file=Path(directory) / "missing.json"
            ), "")

    def test_invalid_local_configuration_has_an_actionable_error(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "local-demo-links.json"
            for value in ("not JSON", "[]", '{"language_services": 42}'):
                path.write_text(value)
                with self.subTest(value=value), self.assertRaisesRegex(RuntimeError, "[Ll]ocal demo links"):
                    language_services_destination(None, development_server=True, runtime_file=path)
