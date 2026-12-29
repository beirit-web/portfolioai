"""Serve an explicit list of public files without exposing the source directory."""

from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
from urllib.parse import parse_qs, urlencode

from .seo import load_translations, render_page, validate_origin


FILES = {
    "index.html": "text/html; charset=utf-8",
    "impressum.html": "text/html; charset=utf-8",
    "datenschutz.html": "text/html; charset=utf-8",
    "infoblatt.html": "text/html; charset=utf-8",
    "styles.css": "text/css; charset=utf-8",
    "translations-data.js": "text/javascript; charset=utf-8",
    "favicon.svg": "image/svg+xml",
    "favicon.ico": "image/x-icon",
    "favicon-96.png": "image/png",
    "apple-touch-icon.png": "image/png",
    "translations.js": "text/javascript; charset=utf-8",
    "release-content.js": "text/javascript; charset=utf-8",
    "page.js": "text/javascript; charset=utf-8",
    "snow.js": "text/javascript; charset=utf-8",
    "service-calendar.js": "text/javascript; charset=utf-8",
    "service-calendar.css": "text/css; charset=utf-8",
    "christmas-garland.svg": "image/svg+xml",
    "christmas-lights-1.svg": "image/svg+xml",
    "christmas-lights-2.svg": "image/svg+xml",
    "christmas-hat.svg": "image/svg+xml",
    "portrait.webp": "image/webp",
}
# Nur als Fehlerseiten, nicht unter eigener Adresse: Sie ersetzen die alten Seiten des Basis-Images.
ERROR_PAGES = {404: "404.html", 500: "500.html"}
REDIRECTS = {
    "/impressum": "/impressum.html", "/impressum/": "/impressum.html",
    "/datenschutz": "/datenschutz.html", "/datenschutz/": "/datenschutz.html",
    "/rechtliches/": "/impressum.html",
    "/ueber-mich": "/#eugen", "/ueber-mich/": "/#eugen",
    "/leistungen/": "/#angebot",
    "/kontakt/": "/#terminkalender", "/termin/": "/#terminkalender",
    "/buchen/": "/#terminkalender", "/spenden/": "/#kontakt",
    # No customer accounts yet: the old sign-up form must not accept new ones.
    "/register": "/", "/register/": "/",
}
# Alte Seiten des Basis-Images samt Unterseiten: Kundenkonten, Handbuch, Wetter, Dolmetscherbereich.
# Sie führen auf die Startseite; ihre Dateien entfernt der Installer (KEPT_ASSETS).
OLD_PATHS = ("/login", "/profil", "/account", "/handbuch", "/weltfrauentag", "/wetter", "/dolmetscher",
             "/kontakt/aktion")
# Die alte Termin-API zeigte belegte Zeiten des früheren Buchungssystems; die Seite braucht sie nicht.
CLOSED = {"/api/events/", "/api/events/batch/"}
SECURITY_TXT = "/.well-known/security.txt"
# Handled by service_calendar.views.submit_request, not by this file server.
CALENDAR_REQUEST = "/api/calendar-request/"
# Handled by service_calendar.sync: the owner's desktop calendar, with a secret key.
CALENDAR_SYNC = "/api/calendar-sync/"
# Names stay the same between releases, so lifetimes are short. Pages are always
# revalidated; everything else a page needs can be reused on the next visit.
PAGE_CACHE = "no-cache"
CODE_CACHE = "public, max-age=300"
IMAGE_CACHE = "public, max-age=86400"
# The calendar reads availability from and sends requests to the same origin.
# Trusted Types ohne eigene Regel: Kein Skript dieser Seite setzt HTML-Text oder Skriptadressen.
SECURITY_HEADERS = {
    "Cache-Control": PAGE_CACHE,
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Robots-Tag": "noindex, nofollow",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": (
        "default-src 'none'; img-src 'self'; media-src 'self'; script-src 'self'; style-src 'self'; "
        "base-uri 'none'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; "
        "require-trusted-types-for 'script'; trusted-types 'none'"
    ),
}


def security_txt(contact, origin):
    """RFC 9116 contact for security reports, with an expiry renewed per request."""
    expires = datetime.now(timezone.utc) + timedelta(days=180)
    return "\n".join([
        f"Contact: mailto:{contact}",
        f"Expires: {expires:%Y-%m-%dT%H:%M:%SZ}",
        "Preferred-Languages: de, ru, uk",
        f"Canonical: {validate_origin(origin)}{SECURITY_TXT}",
    ]) + "\n"


class PreparationSite:
    def __init__(self, root):
        self.root = Path(root)
        # Fail at startup if a deployment is incomplete. Only these files are public.
        for filename in (*FILES, *ERROR_PAGES.values()):
            if not (self.root / filename).is_file():
                raise FileNotFoundError(f"Missing preparation asset: {filename}")

        self.files = FILES
        self.translations = load_translations(self.root)

    def error_page(self, status, method="GET", query="", origin="https://languages.example.com"):
        """Schlanke Fehlerseite in der Sprache aus ?lang, ohne Skripte und ohne canonical."""
        filename = ERROR_PAGES[status]
        try:
            language = parse_qs(query, max_num_fields=50).get("lang", [""])[0]
        except ValueError:
            language = ""
        language = language if language in {"de", "ru"} else "de"
        body = render_page((self.root / filename).read_text(), filename, language, origin, self.translations).encode()
        headers = {**SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8", "Content-Language": language,
                   "Content-Length": str(len(body))}
        return status, headers, b"" if method == "HEAD" else body

    def response(self, path, method="GET", query="", origin="https://languages.example.com"):
        filename = "index.html" if path == "/" else path.removeprefix("/")
        redirect = REDIRECTS.get(path) or (
            "/" if path in OLD_PATHS or path.startswith(tuple(p + "/" for p in OLD_PATHS)) else None)
        if (filename not in self.files and not redirect and path not in CLOSED
                and path not in {"/robots.txt", "/sitemap.xml", SECURITY_TXT}):
            return None
        headers = dict(SECURITY_HEADERS)
        if path in CLOSED:
            headers["Content-Type"] = "text/plain; charset=utf-8"
            return 404, headers, b"" if method == "HEAD" else b"Not found\n"
        if method not in {"GET", "HEAD"}:
            headers.update({"Allow": "GET, HEAD", "Content-Type": "text/plain; charset=utf-8"})
            return 405, headers, b"Method not allowed"
        try:
            language = parse_qs(query, max_num_fields=50).get("lang", [""])[0]
        except ValueError:
            language = ""
        if redirect:
            target, separator, fragment = redirect.partition("#")
            if language in {"de", "ru"}:
                target += "?" + urlencode({"lang": language})
            headers["Location"] = target + (separator + fragment if separator else "")
            return 302, headers, b""
        if path == "/robots.txt":
            # Let crawlers read noindex on the public pages; keep old backend paths out.
            rules = ["User-agent: *", "Allow: /$", "Allow: /?", *[f"Allow: /{name}" for name in self.files], "Disallow: /"]
            body = ("\n".join(rules) + "\n").encode()
            headers["Content-Type"] = "text/plain; charset=utf-8"
        elif path == SECURITY_TXT:
            contact = os.environ.get("SECURITY_CONTACT_EMAIL", "").strip()
            headers["Content-Type"] = "text/plain; charset=utf-8"
            if not contact:
                # Never fall through to the sample contact of the existing backend.
                return 404, headers, b"" if method == "HEAD" else b"Not found\n"
            body = security_txt(contact, origin).encode()
        elif path == "/sitemap.xml":
            # No pages are submitted for indexing while preparation noindex is active.
            body = b'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>'
            headers["Content-Type"] = "application/xml; charset=utf-8"
        else:
            body = (self.root / filename).read_bytes()
            if filename.endswith(".html"):
                language = language if language in {"de", "ru"} else "de"
                body = render_page(body.decode(), filename, language, origin, self.translations).encode()
                headers["Content-Language"] = language
            else:
                is_media = self.files[filename].startswith("image/")
                headers["Cache-Control"] = IMAGE_CACHE if is_media else CODE_CACHE
            headers["Content-Type"] = self.files[filename]
        headers["Content-Length"] = str(len(body))
        return 200, headers, b"" if method == "HEAD" else body
