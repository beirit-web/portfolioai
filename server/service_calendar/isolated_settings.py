"""Isolated fictional test database, independent of production configuration."""
from pathlib import Path

SECRET_KEY = "fictional-calendar-tests-only"
DEBUG = True
ALLOWED_HOSTS = ["testserver", "localhost", "127.0.0.1"]
ROOT_URLCONF = "service_calendar.isolated_urls"
INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "service_calendar.apps.ServiceCalendarConfig",
    # The service image's older contact models, stand-in under their label "pages".
    "legacy_pages_fixture.apps.LegacyPagesFixtureConfig",
]
MIDDLEWARE = [
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "service_calendar.anmeldesperre.BekanntesGeraetMiddleware",
    "service_calendar.zweifaktor.ZweiFaktorMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
]
# The reply templates are shared with the portfolio and live in its template folder.
SHARED_TEMPLATES = Path(__file__).resolve().parent.parent / "templates"
TEMPLATES = [{"BACKEND": "django.template.backends.django.DjangoTemplates", "APP_DIRS": True,
              "DIRS": [SHARED_TEMPLATES],
              "OPTIONS": {"context_processors": ["django.template.context_processors.request",
                  "django.contrib.auth.context_processors.auth", "django.contrib.messages.context_processors.messages"]}}]
# Wie im Service-Image: das Passwort-Backend mit Anmeldesperre.
AUTHENTICATION_BACKENDS = ["service_calendar.anmeldesperre.AnmeldeSperre"]
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}}
STATIC_URL = "/static/"
TIME_ZONE = "Europe/Berlin"
USE_TZ = True
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
