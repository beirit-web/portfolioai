"""Serve an explicit list of public files without exposing the source directory."""

from pathlib import Path
from urllib.parse import parse_qs, urlencode


FILES = {
    "index.html": "text/html; charset=utf-8",
    "impressum.html": "text/html; charset=utf-8",
    "datenschutz.html": "text/html; charset=utf-8",
    "styles.css": "text/css; charset=utf-8",
    "translations.js": "text/javascript; charset=utf-8",
    "release-content.js": "text/javascript; charset=utf-8",
    "portrait.webp": "image/webp",
}
REDIRECTS = {
    "/impressum": "/impressum.html", "/impressum/": "/impressum.html",
    "/datenschutz": "/datenschutz.html", "/datenschutz/": "/datenschutz.html",
    "/rechtliches/": "/impressum.html",
    "/ueber-mich": "/#eugen", "/ueber-mich/": "/#eugen",
    "/leistungen/": "/#angebot",
    "/kontakt/": "/#launch-title", "/termin/": "/#launch-title",
    "/buchen/": "/#launch-title", "/spenden/": "/#launch-title",
}
SECURITY_HEADERS = {
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex, nofollow",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": (
        "default-src 'none'; img-src 'self'; script-src 'self'; style-src 'self'; "
        "base-uri 'none'; connect-src 'none'; form-action 'none'; frame-ancestors 'none'"
    ),
}


class PreparationSite:
    def __init__(self, root):
        self.root = Path(root)
        # Fail at startup if a deployment is incomplete. Only these files are public.
        for filename in FILES:
            if not (self.root / filename).is_file():
                raise FileNotFoundError(f"Missing preparation asset: {filename}")

    def response(self, path, method="GET", query=""):
        filename = "index.html" if path == "/" else path.removeprefix("/")
        if filename not in FILES and path not in REDIRECTS and path != "/robots.txt":
            return None
        headers = dict(SECURITY_HEADERS)
        if method not in {"GET", "HEAD"}:
            headers.update({"Allow": "GET, HEAD", "Content-Type": "text/plain; charset=utf-8"})
            return 405, headers, b"Method not allowed"
        if path in REDIRECTS:
            target, separator, fragment = REDIRECTS[path].partition("#")
            language = parse_qs(query).get("lang", [""])[0]
            if language in {"de", "ru"}:
                target += "?" + urlencode({"lang": language})
            headers["Location"] = target + (separator + fragment if separator else "")
            return 302, headers, b""
        if path == "/robots.txt":
            body = b"User-agent: *\nDisallow: /\n"
            headers["Content-Type"] = "text/plain; charset=utf-8"
        else:
            body = (self.root / filename).read_bytes()
            headers["Content-Type"] = FILES[filename]
        headers["Content-Length"] = str(len(body))
        return 200, headers, b"" if method == "HEAD" else body
