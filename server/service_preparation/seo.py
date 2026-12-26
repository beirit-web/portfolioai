"""Render shared language data and metadata before the page reaches a crawler."""

from html import escape
import json
import re
from urllib.parse import urlsplit


DATA_PREFIX = "const SERVICE_TRANSLATIONS = "


def load_translations(root):
    source = (root / "translations-data.js").read_text()
    if not source.startswith(DATA_PREFIX) or not source.endswith(";\n"):
        raise ValueError("Unexpected shared translations format")
    return json.loads(source[len(DATA_PREFIX):-2])


def validate_origin(value):
    origin = urlsplit(value)
    if (origin.scheme not in {"http", "https"} or not origin.netloc
            or origin.username or origin.password or origin.query or origin.fragment
            or origin.path not in {"", "/"}):
        raise ValueError("The preparation origin must be an HTTP(S) origin")
    return f"{origin.scheme}://{origin.netloc}"


def render_page(source, filename, language, origin, data):
    origin = validate_origin(origin)
    page_path = "/" if filename == "index.html" else "/" + filename
    base_url = origin + page_path
    canonical = base_url + ("?lang=ru" if language == "ru" else "")
    if language == "ru":
        translations = data["ru"]
        # Translation nodes deliberately contain text only, never nested markup.
        source = re.sub(
            r'(<(?P<tag>[a-z0-9]+)\b[^>]*data-i18n="(?P<key>[^"]+)"[^>]*>)[^<]*(</(?P=tag)>)',
            lambda m: m[1] + escape(translations[m['key']]) + m[4], source,
        )
        def translate_aria(match):
            tag = match[0]
            key = re.search(r'data-i18n-aria="([^"]+)"', tag)[1]
            return re.sub(r'aria-label="[^"]*"', lambda _: 'aria-label="' + escape(translations[key], quote=True) + '"', tag)
        source = re.sub(r'<[^>]+data-i18n-aria="[^"]+"[^>]*>', translate_aria, source)
        source = source.replace('<html lang="de">', '<html lang="ru">')
        source = source.replace('>Eugen Beirit<', '>Евгений Байрит<').replace('>Eugen<', '>Евгений<')
        source = source.replace('alt="Eugen Beirit"', 'alt="Евгений Байрит"')
        source = source.replace('aria-label="Eugen Beirit – Startseite"', 'aria-label="Евгений Байрит — главная страница"')
        source = re.sub(r'href="(/?[a-z-]+\.html)(#[a-z-]+)?"', r'href="\1?lang=ru\2"', source)
        def active_language(match):
            tag = re.sub(r' aria-current="page"', '', match[0])
            return tag[:-1] + (' aria-current="page">' if 'data-language="ru"' in tag else '>')
        source = re.sub(r'<a\b[^>]*data-language="(?:de|ru)"[^>]*>', active_language, source)
    # The site's own name on the printable sheet, without a fixed domain in the source.
    source = source.replace('<!-- SERVICE_HOST -->', escape(urlsplit(origin).netloc))
    metadata = data['seo'][filename][language]
    source = re.sub(r'<title>.*?</title>', lambda _: '<title>' + escape(metadata['title']) + '</title>', source)
    source = re.sub(r'<meta name="description"[^>]*>', lambda _: '<meta name="description" content="' + escape(metadata['description'], quote=True) + '">', source)
    meta = {
        'og:type': 'website', 'og:title': metadata['title'], 'og:description': metadata['description'],
        'og:url': canonical, 'og:site_name': data['siteName'][language],
        'og:locale': 'ru_RU' if language == 'ru' else 'de_DE',
        'og:locale:alternate': 'de_DE' if language == 'ru' else 'ru_RU',
        'og:image': origin + '/portrait.webp', 'og:image:type': 'image/webp',
        'og:image:width': '720', 'og:image:height': '960', 'og:image:alt': data['imageAlt'][language],
        'twitter:card': 'summary', 'twitter:title': metadata['title'],
        'twitter:description': metadata['description'], 'twitter:image': origin + '/portrait.webp',
        'twitter:image:alt': data['imageAlt'][language],
    }
    tags = ['<link rel="canonical" href="' + escape(canonical, quote=True) + '">']
    for code, suffix in [('de', ''), ('ru', '?lang=ru'), ('x-default', '')]:
        tags.append(f'<link rel="alternate" hreflang="{code}" href="{escape(base_url + suffix, quote=True)}">')
    for name, value in meta.items():
        attribute = 'property' if name.startswith('og:') else 'name'
        tags.append(f'<meta {attribute}="{name}" content="{escape(value, quote=True)}">')
    return source.replace('<!-- SERVICE_METADATA -->', '\n  '.join(tags))
