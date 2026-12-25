from functools import lru_cache
from hashlib import md5
from pathlib import Path
import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from django import template
from django.conf import settings
from django.contrib.staticfiles import finders
from django.utils.safestring import mark_safe
from django.templatetags.static import static

register = template.Library()


def _find_asset(path: str) -> Path | None:
    absolute_path = finders.find(path)
    if isinstance(absolute_path, (list, tuple)):
        absolute_path = absolute_path[0] if absolute_path else None
    if not absolute_path:
        return None
    return Path(absolute_path)


@lru_cache(maxsize=512)
def _asset_fingerprint_cached(path: str, mtime_ns: int, size: int) -> str:
    del mtime_ns, size
    asset_path = _find_asset(path)
    if not asset_path:
        return "missing"

    digest = md5(usedforsecurity=False)
    with asset_path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()[:12]


def _asset_fingerprint(path: str) -> str:
    asset_path = _find_asset(path)
    if not asset_path:
        return "missing"
    stat = asset_path.stat()
    return _asset_fingerprint_cached(path, stat.st_mtime_ns, stat.st_size)


@lru_cache(maxsize=128)
def _inline_asset_cached(path: str, mtime_ns: int, size: int) -> str:
    del mtime_ns, size
    asset_path = _find_asset(path)
    if not asset_path:
        return ""
    return asset_path.read_text(encoding="utf-8")


@lru_cache(maxsize=128)
def _inline_versioned_asset_cached(path: str, mtime_ns: int, size: int) -> str:
    return version_static_media(_inline_asset_cached(path, mtime_ns, size))


def _append_version(url: str, version: str) -> str:
    parsed = urlsplit(url)
    query = dict(parse_qsl(parsed.query, keep_blank_values=True))
    query["v"] = version
    return urlunsplit(
        (parsed.scheme, parsed.netloc, parsed.path, urlencode(query), parsed.fragment)
    )


@register.simple_tag
def asset_url(path: str) -> str:
    return _append_version(static(path), _asset_fingerprint(path))


# Bilder und Schriften, die das vorgerenderte HTML und eingebettetes CSS als feste
# "/static/…"-Adresse nennen. Eine Adresse, die schon eine Abfrage trägt, bleibt unberührt.
_STATIC_MEDIA_RE = re.compile(
    r"(?<![\w/])/static/([A-Za-z0-9_./-]+\.(?:avif|gif|ico|jpe?g|png|svg|webp|woff2?))(?![\w?.-])")


def _versioned_media_url(match: re.Match) -> str:
    path = match.group(1)
    if ".." in path or not _find_asset(path):
        return match.group(0)
    try:
        return asset_url(path)
    except ValueError:
        # Fehlt die Datei im Manifest, bleibt die feste Adresse mit kurzem Cache stehen.
        return match.group(0)


def version_static_media(text: str) -> str:
    """Hängt an Bild- und Schriftadressen die Prüfsumme an, damit der Browser sie lange behält."""
    if getattr(settings, "STATIC_URL", "/static/").rstrip("/") != "/static":
        return text
    return _STATIC_MEDIA_RE.sub(_versioned_media_url, text)


@register.simple_tag
def inline_asset(path: str) -> str:
    asset_path = _find_asset(path)
    if not asset_path:
        return mark_safe("")
    stat = asset_path.stat()
    return mark_safe(_inline_versioned_asset_cached(path, stat.st_mtime_ns, stat.st_size))
