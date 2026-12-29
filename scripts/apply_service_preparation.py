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


LOGIN_LOCK_MARKER = "# Managed login lockout"
LOGIN_LOCK_CONFIGURATION = '''
# Managed login lockout
# Ersetzt Djangos Passwort-Backend durch dasselbe mit Sperre nach zu vielen Fehlversuchen.
AUTHENTICATION_BACKENDS = [
    "service_calendar.anmeldesperre.AnmeldeSperre" if backend == "django.contrib.auth.backends.ModelBackend" else backend
    for backend in globals().get("AUTHENTICATION_BACKENDS", ["django.contrib.auth.backends.ModelBackend"])]
'''


TWO_FACTOR_MARKER = "# Managed two-factor login"
TWO_FACTOR_CONFIGURATION = '''
# Managed two-factor login
# Nach dem Passwort fragt der Admin nach dem Code aus der App, wenn das Konto sie eingeschaltet hat.
# Davor das Cookie für bekannte Geräte, das nach vollständiger Anmeldung gesetzt wird.
for _position, _middleware in enumerate(("service_calendar.anmeldesperre.BekanntesGeraetMiddleware",
                                         "service_calendar.zweifaktor.ZweiFaktorMiddleware"), start=1):
    if _middleware not in MIDDLEWARE:
        MIDDLEWARE.insert(MIDDLEWARE.index("django.contrib.auth.middleware.AuthenticationMiddleware") + _position,
                          _middleware)
'''


CSP_MARKER = "# Managed content security policy"
CSP_CONFIGURATION = '''
# Managed content security policy
# Durchgesetzt für alles, was das Basis-Image ausliefert: Admin, Fehlerseiten und API.
# Skripte und Styles nur als Dateien von hier. Nur die Vorschau einer Antwort-Mail erlaubt
# style-Attribute (service_calendar.reply_mail). Kein Trusted Types, denn Djangos Admin-Skripte
# setzen HTML-Text.
# Die öffentlichen Seiten bringen ihre eigene, strengere Richtlinie mit (service_preparation/site.py).
CONTENT_SECURITY_POLICY_ENFORCE = True
CONTENT_SECURITY_POLICY = (
    "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; "
    "img-src 'self' data:; font-src 'self'; style-src 'self'; script-src 'self'; "
    "script-src-attr 'none'; connect-src 'self'; frame-src 'none'; media-src 'self'; worker-src 'none'; "
    "manifest-src 'self'"
)
'''


STATIC_STORAGE = re.compile(r'^STATICFILES_STORAGE = "([\w.]+)"$', re.M)


def use_storages_setting(content):
    """Django 5.1 ignores STATICFILES_STORAGE, which would drop hashed file names."""
    return STATIC_STORAGE.sub(lambda match: f'''STORAGES = {{
    "default": {{"BACKEND": "django.core.files.storage.FileSystemStorage"}},
    "staticfiles": {{"BACKEND": "{match[1]}"}},
}}''', content)


# Loaded in this order after the older admin styles; equal rules of later files win.
ADMIN_STYLES = ("admin-pickers.css", "admin-light.css", "admin-layout.css", "admin-overview.css")


def style_link(name):
    return f"""  <link rel="stylesheet" href="{{% asset_url 'css/{name}' %}}">\n"""


STYLE_LINKS = "".join(map(style_link, ADMIN_STYLES))
# Mit dem Portfolio geteilt (server/assets/css) oder nur von einzelnen Seiten geladen: werden
# mit installiert, aber nicht auf jeder Seite verlinkt; admin-password.css verlinkt der Installer.
SHARED_STYLES = ("admin-password.css", "admin-reply.css", "admin-zweifaktor.css")
PAGE_STYLES = ("admin-calendar.css", "konto.css")
ADMIN_SCRIPTS = ("admin-theme.js", "admin-password.js", "admin-pages.js")
PASSWORD_STYLE = style_link("admin-password.css")
# Der große Style-Block des Basis-Images wird zur Datei: Die CSP lässt kein <style> im HTML zu.
BASE_STYLES = "admin-base.css"
INLINE_STYLES = re.compile(r"^  <style>\n(.*?)^  </style>\n", re.S | re.M)
# Images built before the styles were split still link the single file.
FORMER_STYLES = "admin-mobile.css"
THEME_SCRIPT = '  <script src="{% asset_url \'js/admin-theme.js\' %}"></script>\n'
PASSWORD_SCRIPT = '  <script src="{% asset_url \'js/admin-password.js\' %}" defer></script>\n'
PAGES_SCRIPT = '  <script src="{% asset_url \'js/admin-pages.js\' %}" defer></script>\n'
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
    if style_link(FORMER_STYLES) in content:
        content = content.replace(style_link(FORMER_STYLES), STYLE_LINKS)
        page.write_text(content)
        (root / "assets/css" / FORMER_STYLES).unlink(missing_ok=True)
    if STYLE_LINKS not in content:
        # Prepare every change first, so an unknown template is left untouched.
        content = replace_once(STYLES_END, "  </style>\n" + STYLE_LINKS, content, "end of the admin styles")
        content = replace_once(DEVICE_LOCK, "", content, "device lock")
        unlocked = replace_once(DEVICE_LOCK_STYLES, "", styles.read_text(), "device lock style block")
        zoomable = replace_once(
            VIEWPORT, 'content="width=device-width, initial-scale=1.0"', base.read_text(), "viewport setting")
        page.write_text(content)
        styles.write_text(unlocked)
        base.write_text(zoomable)
    # The light design needs its script right after the styles. Older images
    # already have the style links, so each script is added on its own.
    content = page.read_text()
    anchor = STYLE_LINKS
    for script in (PASSWORD_STYLE, THEME_SCRIPT, PASSWORD_SCRIPT, PAGES_SCRIPT):
        if script not in content:
            content = replace_once(re.compile(re.escape(anchor)), anchor + script, content, "admin styles link")
        anchor += script
    page.write_text(content)
    for name in (*ADMIN_STYLES, *SHARED_STYLES, *PAGE_STYLES):
        shutil.copyfile(root / "service_preparation" / name, root / "assets/css" / name)
    (root / "assets/js").mkdir(parents=True, exist_ok=True)
    for script in ADMIN_SCRIPTS:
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


CLOSED_DAYS_MARKER = "# Managed closed days navigation"
CLOSED_DAYS_NAVIGATION = '''

# Managed closed days navigation
MODEL_CONFIG["service_calendar.calendarclosedday"] = {
    "section": "scheduling", "subsection": "public_calendar",
    "subsection_label": "Öffentlicher Kalender",
    "subsection_summary": "Terminzeiten pflegen; öffentlich erscheint nur die Verfügbarkeit",
    "entry_summary": "Ganze Tage sperren, zum Beispiel für Urlaub; der Hinweis bleibt intern",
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
    for marker, block in ((REQUESTS_MARKER, REQUESTS_NAVIGATION), (CLOSED_DAYS_MARKER, CLOSED_DAYS_NAVIGATION),
                          (LEGACY_MARKER, LEGACY_NAVIGATION)):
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


INLINE_SCRIPT = re.compile(r"<script>.*?</script>", re.S)
TREE_SCRIPT = re.compile(r"\n *<script>\s*document\.addEventListener\(\"DOMContentLoaded\"[^<]*?data-tree-summary[^<]*?</script>")


def move_admin_styles(root):
    """Den Style-Block des Admins unverändert in eine Datei an derselben Stelle der Kaskade legen."""
    page = root / "templates/admin/base_site.html"
    content = page.read_text()
    match = INLINE_STYLES.search(content)
    if not match:
        return
    (root / "assets/css" / BASE_STYLES).write_text(match[1])
    content = content[:match.start()] + style_link(BASE_STYLES) + content[match.end():]
    if "<style" in content:
        raise ValueError("Unexpected second style block in the admin template")
    page.write_text(content)


def drop_inline_scripts(root):
    """Die CSP blockiert Inline-Skripte. Das einzige im Admin steckt jetzt in admin-pages.js;
    ein unbekanntes bricht den Bau ab, statt im Admin still nicht zu laufen."""
    index = root / "templates/admin/index.html"
    content = index.read_text()
    if not INLINE_SCRIPT.search(content):
        return
    content = replace_once(TREE_SCRIPT, "", content, "start page tree script")
    if INLINE_SCRIPT.search(content):
        raise ValueError("Unexpected inline script on the admin start page")
    index.write_text(content)


def apply_preparation(root):
    settings = root / "config/settings.py"
    content = settings.read_text()
    if 'config.middleware.LoginRequiredMiddleware' not in content:
        raise ValueError("Expected the verified service middleware configuration")
    content = use_storages_setting(content)
    # Each block is added once, so an image that already has the pages also gets
    # later blocks, and repeated builds leave the settings unchanged.
    for marker, configuration in ((MARKER, CONFIGURATION), (PAYMENTS_MARKER, PAYMENTS_CONFIGURATION),
                                  (LOGIN_LOCK_MARKER, LOGIN_LOCK_CONFIGURATION),
                                  (TWO_FACTOR_MARKER, TWO_FACTOR_CONFIGURATION), (CSP_MARKER, CSP_CONFIGURATION)):
        if marker not in content:
            content = content.rstrip() + "\n" + configuration
    settings.write_text(content)


# Reste des Basis-Images, die zur Laufzeit niemand liest: Notizen, Entwürfe, Werkzeug-Ordner
# und Dateien für frühere Deploy-Wege. Der Start braucht nur bin/entrypoint.sh; LICENSE bleibt.
LEFTOVERS = (
    ".agents", ".codex", ".dockerignore", ".gitignore", "Dockerfile", "README.md",
    "anweisung.txt", "docs", "fly.coachingservice.toml", "fly.toml", "formularbeispiel.html",
    "handbuch.txt", "package-lock.json", "package.json", "paralax.txt", "render.yaml",
    "bin/check_deploy_isolation.py", "bin/fly-deploy-local.sh", "bin/fly-secrets-import.sh",
    "bin/set-mail-secrets.sh",
)


def remove_leftovers(root):
    """Entfernt die Reste; fehlt einer schon, ist das kein Fehler."""
    for name in LEFTOVERS:
        path = root / name
        if path.is_dir():
            shutil.rmtree(path)
        elif path.exists():
            path.unlink()


# Nur diese Dateien aus assets/ liefert das Image unter /static/ aus, dazu die von Djangos Admin.
# Alles andere gehörte zum alten Kundenbereich und wird entfernt.
KEPT_ASSETS = frozenset((
    "css/root.css", "css/main.css", "css/admin-root.css", "css/admin-explorer.css",
    "js/chat-autorefresh.js",
    "images/eugen-beirit-sprachdienstleistungen.svg", "images/language-bg.webp",
    f"css/{BASE_STYLES}",
    *(f"css/{name}" for name in (*ADMIN_STYLES, *SHARED_STYLES, *PAGE_STYLES)),
    *(f"js/{name}" for name in ADMIN_SCRIPTS),
))
HINT_SETTING = re.compile(r'^[ \t]*BASE_DIR / "hint\.css-[\d.]+",[ \t]*\n', re.M)


def install_account_pages(root):
    """Ersetzt die Seiten zum Zurücksetzen des Passworts: Die alten laden entfernte Dateien."""
    shutil.copytree(root / "service_preparation/templates", root / "templates", dirs_exist_ok=True)


def remove_old_assets(root):
    """Entfernt die Dateien des alten Kundenbereichs; collectstatic baut staticfiles/ danach neu auf."""
    assets = root / "assets"
    missing = sorted(name for name in KEPT_ASSETS if not (assets / name).is_file())
    if missing:
        raise ValueError(f"Expected admin assets are missing: {missing}")
    # Rückwärts sortiert kommen Dateien vor ihren Ordnern an die Reihe.
    for path in sorted(assets.rglob("*"), reverse=True):
        if path.is_dir() and not path.is_symlink():
            if not any(path.iterdir()):
                path.rmdir()
        elif path.relative_to(assets).as_posix() not in KEPT_ASSETS:
            path.unlink()
    # Hier liegen noch alle früher eingesammelten Kopien, auch die mit Prüfsumme im Namen.
    shutil.rmtree(root / "staticfiles", ignore_errors=True)
    for package in root.glob("hint.css-*"):
        shutil.rmtree(package)
    settings = root / "config/settings.py"
    settings.write_text(HINT_SETTING.sub("", settings.read_text()))


if __name__ == "__main__":
    apply_preparation(Path("/code"))
    enable_phone_administration(Path("/code"))
    list_calendar_requests(Path("/code"))
    show_service_overview(Path("/code"))
    drop_inline_scripts(Path("/code"))
    move_admin_styles(Path("/code"))
    install_account_pages(Path("/code"))
    remove_old_assets(Path("/code"))
    remove_leftovers(Path("/code"))
