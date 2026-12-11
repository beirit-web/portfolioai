"""Install the preparation pages in a verified existing service image."""

from pathlib import Path


MARKER = "# Managed language-services preparation pages"
CONFIGURATION = '''
# Managed language-services preparation pages
_preparation_middleware = "service_preparation.middleware.PreparationMiddleware"
if _preparation_middleware not in MIDDLEWARE:
    MIDDLEWARE.insert(MIDDLEWARE.index("config.middleware.LoginRequiredMiddleware"), _preparation_middleware)
'''


def apply_preparation(root):
    settings = root / "config/settings.py"
    content = settings.read_text()
    if MARKER not in content:
        if 'config.middleware.LoginRequiredMiddleware' not in content:
            raise ValueError("Expected the verified service middleware configuration")
        settings.write_text(content.rstrip() + "\n" + CONFIGURATION)


if __name__ == "__main__":
    apply_preparation(Path("/code"))
