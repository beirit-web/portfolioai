"""Exercise the finished service image once, against a throwaway database.

Runs during the image build, so an incompatible update never reaches the host.
"""

import json
import os
import re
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


def check_leftovers(root):
    """Die Reste des Basis-Images sind weg, der Start (bin/entrypoint.sh) ist noch da."""
    from apply_service_preparation import LEFTOVERS
    remaining = [name for name in LEFTOVERS if (root / name).exists()]
    assert not remaining, remaining
    assert (root / "bin/entrypoint.sh").is_file(), "bin/entrypoint.sh is missing"


ASSET_REFERENCE = re.compile(r"""['"]((?:css|js|images|admin)/[\w./-]+\.(?:css|js|svg|png|webp))['"]""")


def check_assets(static_root):
    """Ausgeliefert wird nur, was der Installer behält, dazu die Dateien von Djangos Admin."""
    from apply_service_preparation import KEPT_ASSETS
    served = {name for name in json.loads((static_root / "staticfiles.json").read_text())["paths"]
              if not name.startswith("admin/")}
    assert served == KEPT_ASSETS, sorted(served ^ KEPT_ASSETS)


def check_admin_references(root, find):
    """Jede Datei, die der Admin nennt, ist noch da, auch auf Seiten, die der Bau nicht aufruft."""
    sources = [*(root / "templates/admin").rglob("*.html"), *(root / "service_calendar/templates").rglob("*.html"),
               root / "pages/admin.py"]
    missing = {(str(source.relative_to(root)), name) for source in sources
               for name in ASSET_REFERENCE.findall(source.read_text()) if not find(name)}
    assert not missing, sorted(missing)


def verify(expected_version):
    check_leftovers(Path.cwd())
    import django
    from django.conf import settings
    from django.core.management import call_command

    assert django.get_version() == expected_version, django.get_version()
    django.setup()
    call_command("check")
    # Update the served files, including those of the new administration.
    call_command("collectstatic", interactive=False, verbosity=1)
    from django.contrib.staticfiles import finders
    check_assets(Path(settings.STATIC_ROOT))
    check_admin_references(Path.cwd(), finders.find)
    call_command("migrate", verbosity=0)

    # Closed days of the image's older list must arrive in the calendar, with the
    # older list itself unchanged. Checked here against the image's real table.
    from datetime import date, timedelta
    from django.apps import apps
    old_days = apps.get_model("pages", "UnavailableDay")
    old_days.objects.create(date=date(2030, 3, 15), note="Beispiel")
    call_command("migrate", "service_calendar", "0005", verbosity=0)
    call_command("migrate", "service_calendar", verbosity=0)
    closed_days = apps.get_model("service_calendar", "CalendarClosedDay")
    assert list(closed_days.objects.values_list("date", "note")) == [(date(2030, 3, 15), "Beispiel")], \
        "the older closed days were not copied"
    assert old_days.objects.count() == 1, "the older closed days were changed"

    from django.contrib import admin
    from django.contrib.auth import get_user_model
    from django.contrib.staticfiles.storage import staticfiles_storage
    from django.test import Client
    from django.test.utils import override_settings
    from django.urls import reverse
    from django.utils import timezone

    # A silently ignored storage setting would drop the hashed file names.
    stylesheet = staticfiles_storage.url("admin/css/base.css")
    assert stylesheet != "/static/admin/css/base.css", "static files are not versioned"
    with override_settings(ALLOWED_HOSTS=[*settings.ALLOWED_HOSTS, "testserver"]):
        visitor = Client()

        def status(path, client=visitor):
            return client.get(path, secure=True).status_code

        for path, expected in {
            "/": 200, "/?lang=ru": 200, "/impressum.html": 200, "/login/": 302, "/profil/": 302,
            "/handbuch/": 302, "/weltfrauentag/": 302, "/wetter/": 302, "/dolmetscher/bewerbung/": 302,
            "/register/": 302, "/api/events/": 404, "/.well-known/security.txt": 200, reverse("admin:login"): 200,
        }.items():
            assert status(path) == expected, (path, status(path))
        assert status(reverse("admin:index")) == 302, "the administration must require a login"

        # Calendar requests pass the login layer but only as same-origin JSON.
        def request_status(origin):
            return visitor.post("/api/calendar-request/", "{}", content_type="application/json",
                                secure=True, HTTP_ORIGIN=origin).status_code
        assert request_status("https://testserver") == 400, "calendar requests are not validated"
        assert request_status("https://other.example.com") == 403, "calendar requests accept other origins"
        # The desktop sync exists only once its key is set; the build has none.
        assert visitor.post("/api/calendar-sync/", "{}", content_type="application/json",
                            secure=True).status_code == 404, "the calendar sync is open without a key"

        def check_policy(response, path):
            # Durchgesetzte CSP ohne lockere Zweitrichtlinie: Skripte und Styles nur als Dateien,
            # und nichts im HTML, das sie blockieren würde.
            policy = response.headers.get("Content-Security-Policy", "")
            for directive in ("script-src", "style-src"):
                assert re.search(rf"(?:^|;)\s*{directive} 'self'\s*(?:;|$)", policy), (f"loose {directive}", path)
            assert "Content-Security-Policy-Report-Only" not in response.headers, ("loose second policy", path)
            page = response.content.decode()
            assert "<script>" not in page and "<style" not in page, ("inline script or style", path)

        login_response = visitor.get(reverse("admin:login"), secure=True)
        check_policy(login_response, reverse("admin:login"))
        # Unbekannte Adressen bekommen die schlanke Fehlerseite statt der alten des Basis-Images.
        missing = visitor.get("/nicht-vorhanden/", secure=True)
        assert missing.status_code == 404 and 'data-i18n="notFoundTitle"' in missing.content.decode(), \
            "the slim error page is missing"
        check_policy(missing, "/nicht-vorhanden/")
        login = login_response.content.decode()
        for name in ("pickers", "light", "layout", "overview"):
            assert f"css/admin-{name}" in login, f"the admin styles are missing: {name}"
        assert "css/admin-mobile" not in login, "the former admin styles are still linked"
        assert "admin-device-lock" not in login, "the administration is still blocked on phones"

        user = get_user_model().objects.create_superuser(
            "image-check", "image-check@example.com", "Beispiel-Bildpruefung-42!")
        # The first admin login after a long break must not be logged out again by the idle check.
        profiles = apps.get_model("pages", "Profile")
        profiles.objects.get_or_create(user=user)
        profiles.objects.filter(user=user).update(last_activity_at=timezone.now() - timedelta(days=2))
        returning = Client()
        response = returning.post(reverse("admin:login"), {
            "username": "image-check", "password": "Beispiel-Bildpruefung-42!", "next": reverse("admin:index")}, secure=True)
        assert response.status_code == 302, "the admin login failed"
        assert returning.get(reverse("admin:index"), secure=True).status_code == 200, \
            "the first admin login after a break was logged out again"
        staff = Client()
        staff.force_login(user)
        # Die Seiten zum Zurücksetzen des Passworts laden keine der entfernten Dateien mehr.
        from django.contrib.auth.tokens import default_token_generator
        from django.utils.http import urlsafe_base64_encode
        reset_link = reverse("password_reset_confirm", args=[
            urlsafe_base64_encode(str(user.pk).encode()), default_token_generator.make_token(user)])
        for path, expected in {
            reverse("password_reset"): 'name="email"', reverse("password_reset_done"): "E-Mail gesendet",
            reset_link: 'name="new_password1"', reverse("password_reset_confirm", args=["MQ", "falsch-1"]): "Link ungültig",
            reverse("password_reset_complete"): "Passwort geändert", reverse("password_reset_invalid"): "Link ungültig",
        }.items():
            response = staff.get(path, secure=True, follow=True)
            page = response.content.decode()
            assert response.status_code == 200 and expected in page and "css/konto" in page, ("password reset", expected)
            check_policy(response, path)
        pages = [reverse("admin:index")]
        for model in admin.site._registry:
            name = f"{model._meta.app_label}_{model._meta.model_name}"
            pages += [reverse(f"admin:{name}_changelist"), reverse(f"admin:{name}_add")]
        # The phone calendar of the occupied times, with a day opened, in the image's own admin theme.
        calendar = reverse("admin:service_calendar_calendarappointment_calendar")
        pages += [calendar, calendar + "?tag=2030-03-14"]
        assert "Ganzen Tag sperren" in staff.get(calendar + "?tag=2030-03-14", secure=True).content.decode(), \
            "the calendar cannot close whole days"
        start_page = staff.get(reverse("admin:index"), secure=True).content.decode()
        assert reverse("admin:service_calendar_calendarclosedday_changelist") in start_page, "closed days are not linked"
        # The old booking system's lists are linked once, in the folded archive, and not in the menu.
        menu, _, archive = start_page.partition('<details class="service-overview__archive">')
        archive, _, rest = archive.partition("</details>")
        for name in ("appointment", "unavailableday", "callbackrequest", "chatmessage", "chatreply",
                     "accountnotice", "accountdocument", "interpreterapplication"):
            link = f'href="{reverse(f"admin:pages_{name}_changelist")}"'
            assert link in archive, f"missing in the archive: {name}"
            assert link not in menu + rest, f"still in the menu: {name}"
        # The older contact requests answer with the styled e-mail page.
        contact = apps.get_model("pages", "ChatMessage").objects.create(
            contact_email="kunde@example.com", client_hash="image-check", text="Beispielnachricht")
        reply_page = reverse("admin:pages_chatmessage_reply", args=[contact.pk])
        change_page = staff.get(reverse("admin:pages_chatmessage_change", args=[contact.pk]), secure=True)
        assert reply_page in change_page.content.decode(), "contact requests have no e-mail reply button"
        assert "Vorschau" in staff.get(reply_page, secure=True).content.decode(), "the contact reply page is missing"
        pages.append(reply_page)
        # Die Vorschau zeigt Mail-HTML mit style-Attributen: nur sie erlaubt diese, sonst nichts Zusätzliches.
        preview = staff.post(reply_page, {"subject": "Beispiel", "body": "Beispieltext", "action": "preview"}, secure=True)
        assert preview.status_code == 200 and "Vorschau: so sieht" in preview.content.decode(), "the reply preview is missing"
        assert preview.headers["Content-Security-Policy"].endswith("; style-src-attr 'unsafe-inline'"), \
            "the reply preview blocks the e-mail styles"
        assert "<style" not in preview.content.decode(), "inline style block on the reply preview"
        for path in pages:
            # Some models deliberately forbid adding records by hand.
            allowed = {200, 302, 403} if path.endswith("/add/") else {200}
            response = staff.get(path, secure=True)
            code = response.status_code
            if code == 200:
                check_policy(response, path)
            if code == 302 and not path.endswith("/add/"):
                # A list may open a page of its own instead (the calendar); that page must load.
                code = staff.get(path, secure=True, follow=True).status_code
            assert code in allowed, (path, code)
    print(f"Service image verified: Django {expected_version}, {len(pages)} administration pages")


if __name__ == "__main__":
    sys.path.insert(0, os.getcwd())
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    with TemporaryDirectory() as temporary:
        isolate(Path(temporary))
        verify(sys.argv[1])
