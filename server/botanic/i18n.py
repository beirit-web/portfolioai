"""Russian and Ukrainian copy for Botanic, looked up by its German source."""

import json
from functools import lru_cache, wraps
from pathlib import Path

from django.utils import translation
from django.utils.cache import patch_vary_headers

OG_LOCALES = {"de": "de_DE", "ru": "ru_RU", "uk": "uk_UA"}
# Dates: Russian and Ukrainian need the genitive month after the day.
DATE_FORMATS = {
    "de": {"short": "d. M Y", "day": "l, d. F"},
    "ru": {"short": "j E Y", "day": "l, j E"},
    "uk": {"short": "j E Y", "day": "l, j E"},
}


@lru_cache(maxsize=1)
def translations():
    return json.loads(Path(__file__).with_name("translations.json").read_text(encoding="utf-8"))


def plural_index(count, language):
    """Index of the plural form: German has two, Russian and Ukrainian three."""
    count = abs(int(count))
    if language == "de":
        return 0 if count == 1 else 1
    if count % 10 == 1 and count % 100 != 11:
        return 0
    return 1 if 2 <= count % 10 <= 4 and not 12 <= count % 100 <= 14 else 2


def page_text(source, language, count=None, **values):
    """Text in the page language; a list holds plural forms, chosen by count."""
    entry = translations().get(source, {})
    text = entry.get(language) or entry.get("de") or source
    if isinstance(text, list):
        text = text[min(plural_index(count or 0, language), len(text) - 1)]
    if count is not None:
        values["count"] = count
    return text.format(**values) if values else text


def localized(view):
    """Serve a Botanic view in the browser language, Django's own messages included."""
    @wraps(view)
    def wrapper(request, *args, **kwargs):
        from pages.view_context import get_preferred_language

        language = get_preferred_language(request)
        request.botanic_language = language
        with translation.override(language):
            response = view(request, *args, **kwargs)
            if hasattr(response, "render"):
                response.render()
        response.headers.setdefault("Content-Language", language)
        patch_vary_headers(response, ("Accept-Language",))
        return response
    return wrapper


def text_for(request, source, count=None, **values):
    return page_text(source, getattr(request, "botanic_language", "de"), count=count, **values)
