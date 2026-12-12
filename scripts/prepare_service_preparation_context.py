"""Create a minimal, secret-free Docker context for the service preparation overlay."""

import argparse
from pathlib import Path
import shutil
import sys

REPOSITORY = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPOSITORY / "server"))
from service_preparation.site import FILES


def prepare_context(destination):
    destination.mkdir(parents=True, exist_ok=False)
    public = destination / "public"
    package = destination / "service_preparation"
    public.mkdir()
    package.mkdir()
    for filename in FILES:
        shutil.copyfile(REPOSITORY / "apps/sprachdienstleistungen-preparation" / filename, public / filename)
    for filename in ("__init__.py", "site.py", "middleware.py", "seo.py", "tests.py", "admin-mobile.css"):
        shutil.copyfile(REPOSITORY / "server/service_preparation" / filename, package / filename)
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
