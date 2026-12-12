"""Exercise the finished service image once, against a throwaway database.

Runs during the image build, so an incompatible update never reaches the host.
"""

import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory


# The image holds no secrets. These fictional values exist only in this process.
BUILD_ONLY_SETTINGS = {
    "DJANGO_SECRET_KEY": "fake-build-only-key-never-used-by-the-running-service",
    "DJANGO_ALLOWED_HOSTS": "localhost,service.example.com",
    "CSRF_TRUSTED_ORIGINS": "https://service.example.com",
    "SITE_URL": "https://service.example.com",
    "DJANGO_ADMIN_URL": "build-admin/",
    "DJANGO_AUTH_URL_PREFIX": "build-auth/",
    "DJANGO_PASSWORD_RESET_INVALID_URL": "build-auth/reset/",
    "DJANGO_PASSWORD_RESET_URL": "build-reset/",
    "DJANGO_PASSWORD_RESET_DONE_URL": "build-reset/done/",
    "DJANGO_PASSWORD_RESET_CONFIRM_PREFIX": "build-confirm/",
    "DJANGO_PASSWORD_RESET_COMPLETE_URL": "build-confirm/done/",
    "PASSWORD_RESET_DOMAIN": "service.example.com",
    "PASSWORD_RESET_USE_HTTPS": "True",
}


def isolate(directory):
    """Use fictional settings, temporary storage and no email."""
    os.environ.update(BUILD_ONLY_SETTINGS)
    os.environ.update({
        "DB_PATH": str(directory / "verify.sqlite3"), "MEDIA_ROOT": str(directory / "media"),
        "DB_BACKUP_PATH": str(directory / "backups"), "EMAIL_HOST": "", "DJANGO_DEBUG": "False",
        "SECURITY_CONTACT_EMAIL": "security@example.com",
    })


def verify(expected_version):
    import django
    from django.conf import settings
    from django.core.management import call_command

    assert django.get_version() == expected_version, django.get_version()
    django.setup()
    call_command("check")
    # Update the served files, including those of the new administration.
    call_command("collectstatic", interactive=False, verbosity=1)
    call_command("migrate", verbosity=0)

    from django.contrib import admin
    from django.contrib.auth import get_user_model
    from django.contrib.staticfiles.storage import staticfiles_storage
    from django.test import Client
    from django.test.utils import override_settings
    from django.urls import reverse

    # A silently ignored storage setting would drop the hashed file names.
    stylesheet = staticfiles_storage.url("admin/css/base.css")
    assert stylesheet != "/static/admin/css/base.css", "static files are not versioned"
    with override_settings(ALLOWED_HOSTS=[*settings.ALLOWED_HOSTS, "testserver"]):
        visitor = Client()

        def status(path, client=visitor):
            return client.get(path, secure=True).status_code

        for path, expected in {
            "/": 200, "/?lang=ru": 200, "/impressum.html": 200, "/login/": 200, "/register/": 302,
            "/.well-known/security.txt": 200, reverse("admin:login"): 200,
        }.items():
            assert status(path) == expected, (path, status(path))
        assert status(reverse("admin:index")) == 302, "the administration must require a login"

        login = visitor.get(reverse("admin:login"), secure=True).content.decode()
        assert "css/admin-mobile" in login, "the phone styles are missing"
        assert "admin-device-lock" not in login, "the administration is still blocked on phones"

        user = get_user_model().objects.create_superuser(
            "image-check", "image-check@example.com", "Beispiel-Bildpruefung-42!")
        staff = Client()
        staff.force_login(user)
        pages = [reverse("admin:index")]
        for model in admin.site._registry:
            name = f"{model._meta.app_label}_{model._meta.model_name}"
            pages += [reverse(f"admin:{name}_changelist"), reverse(f"admin:{name}_add")]
        for path in pages:
            # Some models deliberately forbid adding records by hand.
            allowed = {200, 302, 403} if path.endswith("/add/") else {200}
            assert status(path, staff) in allowed, (path, status(path, staff))
    print(f"Service image verified: Django {expected_version}, {len(pages)} administration pages")


if __name__ == "__main__":
    sys.path.insert(0, os.getcwd())
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    with TemporaryDirectory() as temporary:
        isolate(Path(temporary))
        verify(sys.argv[1])
