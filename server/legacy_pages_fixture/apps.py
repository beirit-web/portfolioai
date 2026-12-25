from django.apps import AppConfig


class LegacyPagesFixtureConfig(AppConfig):
    name = "legacy_pages_fixture"
    label = "pages"  # As in the service image, where the contact models live in "pages".
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self):
        from . import signals  # noqa: F401
