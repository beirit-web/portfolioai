"""Canonical portfolio asset names and compatibility for existing local links."""

from django.urls import path
from django.views.generic import RedirectView


ASSET_RENAMES = {
    "images/aktueles-logo.png": "images/beirit-web-logo.png",
    "images/aktueles-logo-180.png": "images/beirit-web-logo-180.png",
    "images/aktueles-logo-160.webp": "images/beirit-web-logo-160.webp",
    "images/aktueles-logo-320.webp": "images/beirit-web-logo-320.webp",
    "images/portfolio-vertragsgenerator-main-desktop.webp": "images/portfolio-vertragsgenerator-desktop.webp",
}
REMOVED_GRADE_PAGES = (
    "static/portfolio/notenrechner/",
    "static/portfolio/notenrechner/index.html",
    "static/portfolio/test-main/index.html",
)
# Die frühere Vokabelbox-Seite führt zu „Meine Wörter“ in DeutschLive.
REMOVED_VOCABULARY_PAGES = (
    "static/portfolio/vokabelbox-main/",
    "static/portfolio/vokabelbox-main/index.html",
)
HOUSING_ENTRY_PATHS = (
    "/static/portfolio/wohnungssuche",
    "/static/portfolio/wohnungssuche/",
    "/static/portfolio/wohnungssuche/index.html",
)


def canonical_portfolio_url(value):
    """Normalize known local URLs while preserving custom URLs and their suffixes."""
    if not value or not value.startswith("/static/"):
        return value
    pathname = value.split("?", 1)[0].split("#", 1)[0]
    if pathname in HOUSING_ENTRY_PATHS:
        canonical_path = "/wohnungssuche/"
    else:
        renamed = ASSET_RENAMES.get(pathname[len("/static/"):])
        if renamed is None:
            return value
        canonical_path = "/static/" + renamed
    return canonical_path + value[len(pathname):]


urlpatterns = [
    *[
        path(
            entry.lstrip("/"),
            RedirectView.as_view(url="/wohnungssuche/", permanent=True, query_string=True),
        )
        for entry in HOUSING_ENTRY_PATHS
    ],
    # The standalone grade calculator left the portfolio; its pages lead to the projects.
    *[
        path(entry, RedirectView.as_view(url="/projekte", permanent=True))
        for entry in REMOVED_GRADE_PAGES
    ],
    *[
        path(entry, RedirectView.as_view(url="/deutschlive/words", permanent=True))
        for entry in REMOVED_VOCABULARY_PAGES
    ],
    *[
        path(
            "static/" + old,
            RedirectView.as_view(url="/static/" + new, permanent=True, query_string=True),
        )
        for old, new in ASSET_RENAMES.items()
    ],
]
