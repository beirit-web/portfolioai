"""Install the preparation pages in a verified existing service image."""

from pathlib import Path
import re


MARKER = "# Managed language-services preparation pages"
CONFIGURATION = '''
# Managed language-services preparation pages
_preparation_middleware = "service_preparation.middleware.PreparationMiddleware"
if _preparation_middleware not in MIDDLEWARE:
    MIDDLEWARE.insert(MIDDLEWARE.index("config.middleware.LoginRequiredMiddleware"), _preparation_middleware)
'''


PAYMENTS_MARKER = "# Managed removal of payment providers"
PAYMENTS_CONFIGURATION = '''
# Managed removal of payment providers
_payments_middleware = "service_preparation.middleware.PaymentsDisabledMiddleware"
if _payments_middleware not in MIDDLEWARE:
    MIDDLEWARE.insert(0, _payments_middleware)
'''


STATIC_STORAGE = re.compile(r'^STATICFILES_STORAGE = "([\w.]+)"$', re.M)


def use_storages_setting(content):
    """Django 5.1 ignores STATICFILES_STORAGE, which would drop hashed file names."""
    return STATIC_STORAGE.sub(lambda match: f'''STORAGES = {{
    "default": {{"BACKEND": "django.core.files.storage.FileSystemStorage"}},
    "staticfiles": {{"BACKEND": "{match[1]}"}},
}}''', content)


def apply_preparation(root):
    settings = root / "config/settings.py"
    content = settings.read_text()
    if 'config.middleware.LoginRequiredMiddleware' not in content:
        raise ValueError("Expected the verified service middleware configuration")
    content = use_storages_setting(content)
    # Each block is added once, so an image that already has the pages also gets
    # later blocks, and repeated builds leave the settings unchanged.
    for marker, configuration in ((MARKER, CONFIGURATION), (PAYMENTS_MARKER, PAYMENTS_CONFIGURATION)):
        if marker not in content:
            content = content.rstrip() + "\n" + configuration
    settings.write_text(content)


if __name__ == "__main__":
    apply_preparation(Path("/code"))
