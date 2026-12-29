"""Create a minimal, secret-free Docker context for the service preparation overlay."""

import argparse
from pathlib import Path
import shutil
import sys

REPOSITORY = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPOSITORY / "server"))
from service_preparation.site import ERROR_PAGES, FILES
from apply_service_preparation import ADMIN_STYLES, PAGE_STYLES, SHARED_STYLES


SHARED_MAIL_TEMPLATES = ("emails/notice.html", "emails/reply.html", "emails/reply_card.html", "admin/reply_form.html",
                         "admin/zweifaktor/einrichten.html", "admin/zweifaktor/pruefen.html", "admin/zweifaktor/stil.html")


def prepare_context(destination):
    destination.mkdir(parents=True, exist_ok=False)
    public = destination / "public"
    package = destination / "service_preparation"
    public.mkdir()
    package.mkdir()
    site = REPOSITORY / "apps/sprachdienstleistungen-preparation"
    for filename in (*FILES, *ERROR_PAGES.values()):
        shutil.copyfile(site / filename, public / filename)
    for filename in ("__init__.py", "site.py", "middleware.py", "seo.py", "tests.py", *ADMIN_STYLES, *PAGE_STYLES,
                     "admin-theme.js", "admin-pages.js"):
        shutil.copyfile(REPOSITORY / "server/service_preparation" / filename, package / filename)
    # Eigene Seiten zum Zurücksetzen des Passworts.
    shutil.copytree(REPOSITORY / "server/service_preparation/templates", package / "templates")
    # Styles, die der Admin mit dem Portfolio teilt (Passwort-Auge, Antwortseite, Zwei-Faktor-Seiten).
    for filename in SHARED_STYLES:
        shutil.copyfile(REPOSITORY / "server/assets/css" / filename, package / filename)
    # The password eye is shared with the portfolio admin and built from TypeScript.
    shutil.copyfile(REPOSITORY / "server/assets/js/admin-password.js", package / "admin-password.js")
    # The calendar app ships with its migrations and its own admin templates.
    calendar = destination / "service_calendar"
    sources = [*(REPOSITORY / "server/service_calendar").rglob("*.py"),
               *(REPOSITORY / "server/service_calendar/templates").rglob("*.html")]
    for source in sorted(sources):
        target = calendar / source.relative_to(REPOSITORY / "server/service_calendar")
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
    # E-mails, the reply page and the two-factor pages use templates shared with the portfolio; the app ships its own copy.
    for name in SHARED_MAIL_TEMPLATES:
        target = calendar / "templates" / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(REPOSITORY / "server/templates" / name, target)
    for filename in ("apply_service_preparation.py", "verify_service_image.py"):
        shutil.copyfile(REPOSITORY / "scripts" / filename, destination / filename)
    shutil.copyfile(REPOSITORY / "scripts/service-preparation.Dockerfile", destination / "Dockerfile")
    (destination / ".dockerignore").write_text("**/.env*\n**/__pycache__\n**/*.pyc\n**/.git\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="New directory outside the repository")
    destination = parser.parse_args().destination.resolve()
    if destination == REPOSITORY or REPOSITORY in destination.parents:
        parser.error("The build context must be outside the repository")
    prepare_context(destination)
    print(f"Prepared public pages and runtime only: {destination}")
