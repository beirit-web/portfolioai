"""Install the preparation pages in a verified existing service image."""

from pathlib import Path
import re
import shutil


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


PHONE_STYLES = '  <link rel="stylesheet" href="{% asset_url \'css/admin-mobile.css\' %}">\n'
THEME_SCRIPT = '  <script src="{% asset_url \'js/admin-theme.js\' %}"></script>\n'
PASSWORD_SCRIPT = '  <script src="{% asset_url \'js/admin-password.js\' %}" defer></script>\n'
STYLES_END = re.compile(r"^  </style>\n(?={% endblock %})", re.M)
DEVICE_LOCK = re.compile(
    r'{% block admin_device_lock %}\s*<section class="admin-device-lock".*?</section>\s*{% endblock %}\n*', re.S)
DEVICE_LOCK_STYLES = re.compile(
    r"^@media \(max-width: 820px\) {\n  body\.admin-home-style #container {\n    display: none;\n.*?^}\n", re.S | re.M)
VIEWPORT = re.compile(r'content="user-scalable=no, width=device-width, initial-scale=1\.0, maximum-scale=1\.0"')


def replace_once(pattern, replacement, content, description):
    content, count = pattern.subn(lambda match: replacement, content)
    if count != 1:
        raise ValueError(f"Expected exactly one {description}, found {count}")
    return content


def enable_phone_administration(root):
    """Replace the notice that blocks small screens with a layout that fits them."""
    page, base = root / "templates/admin/base_site.html", root / "templates/admin/base.html"
    styles = root / "assets/css/admin-explorer.css"
    content = page.read_text()
    if PHONE_STYLES not in content:
        # Prepare every change first, so an unknown template is left untouched.
        content = replace_once(STYLES_END, "  </style>\n" + PHONE_STYLES, content, "end of the admin styles")
        content = replace_once(DEVICE_LOCK, "", content, "device lock")
        unlocked = replace_once(DEVICE_LOCK_STYLES, "", styles.read_text(), "device lock style block")
        zoomable = replace_once(
            VIEWPORT, 'content="width=device-width, initial-scale=1.0"', base.read_text(), "viewport setting")
        page.write_text(content)
        styles.write_text(unlocked)
        base.write_text(zoomable)
    # The light design needs its script right after the styles; older images
    # already have the styles link, so the script is added on its own.
    # The scripts follow the styles link; older images already have that
    # link, so each script is added on its own.
    content = page.read_text()
    anchor = PHONE_STYLES
    for script in (THEME_SCRIPT, PASSWORD_SCRIPT):
        if script not in content:
            content = replace_once(re.compile(re.escape(anchor)), anchor + script, content, "admin styles link")
        anchor += script
    page.write_text(content)
    shutil.copyfile(root / "service_preparation/admin-mobile.css", root / "assets/css/admin-mobile.css")
    (root / "assets/js").mkdir(parents=True, exist_ok=True)
    for script in ("admin-theme.js", "admin-password.js"):
        shutil.copyfile(root / "service_preparation" / script, root / "assets/js" / script)


REQUESTS_MARKER = "# Managed calendar request navigation"
REQUESTS_NAVIGATION = '''

# Managed calendar request navigation
MODEL_CONFIG["service_calendar.calendarrequest"] = {
    "section": "scheduling", "subsection": "public_calendar",
    "subsection_label": "Öffentlicher Kalender",
    "subsection_summary": "Terminzeiten pflegen; öffentlich erscheint nur die Verfügbarkeit",
    "entry_summary": "Anfragen aus dem Kalender lesen und als erledigt markieren",
}
'''


LEGACY_MARKER = "# Managed legacy booking navigation"
LEGACY_NAVIGATION = '''

# Managed legacy booking navigation
MODEL_CONFIG["pages.appointment"] = {
    **MODEL_CONFIG.get("pages.appointment", {"section": "scheduling", "subsection": "appointments"}),
    "subsection_label": "Altes Buchungssystem",
    "subsection_summary": "Frühere Buchungen; sie wirken nicht auf den öffentlichen Kalender",
    "entry_summary": "Nur zum Nachsehen; belegte Zeiten unter Kalender-Belegungen eintragen",
}
'''


def list_calendar_requests(root):
    """File visitor requests next to the appointments in the admin overview."""
    dashboard = root / "pages/templatetags/admin_dashboard.py"
    if not dashboard.exists():
        return
    # Each block is added once, also to an image that already has the earlier one.
    for marker, block in ((REQUESTS_MARKER, REQUESTS_NAVIGATION), (LEGACY_MARKER, LEGACY_NAVIGATION)):
        if marker not in dashboard.read_text():
            dashboard.write_text(dashboard.read_text() + block)


OVERVIEW_MARKER = "{# Managed service overview #}"
INDEX_LOAD = re.compile(r"^\{% load i18n log admin_dashboard %\}$", re.M)
INDEX_HERO = re.compile(r'<section class="admin-explorer-hero">.*?</section>', re.S)
INDEX_QUICKLINKS = re.compile(r'<div class="admin-tree-quicklinks">.*?</div>', re.S)


def show_service_overview(root):
    """Open the administration with what needs attention instead of an explanation of its structure."""
    index = root / "templates/admin/index.html"
    content = index.read_text()
    if OVERVIEW_MARKER in content:
        return
    # Prepare every change first, so an unknown template is left untouched.
    content = replace_once(INDEX_LOAD, "{% load i18n log admin_dashboard service_overview %}", content, "template tag loading")
    content = replace_once(INDEX_HERO, OVERVIEW_MARKER + "\n    {% service_overview %}", content, "start page introduction")
    content = replace_once(INDEX_QUICKLINKS, "{% service_quicklinks %}", content, "quick links")
    index.write_text(content)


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
    enable_phone_administration(Path("/code"))
    list_calendar_requests(Path("/code"))
    show_service_overview(Path("/code"))
