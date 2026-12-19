"""Files for crawlers and security researchers, and absolute site URLs."""

import html
from datetime import date, timedelta, timezone as datetime_timezone

from django.conf import settings
from django.http import Http404, HttpResponse
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_GET

from config.deutschlive_seo import (
    ROUTES as DEUTSCHLIVE_ROUTES,
    ROUTE_DATA_PATH,
    app_path as deutschlive_app_path,
)

from .models import Project
from .seo import INTEGRATED_PROJECT_SLUGS
from .vokabelbox import (
    CONTENT_PATH as VOCAB_CONTENT_PATH,
    LANGUAGES as VOCAB_LANGUAGES,
    language_path as vocab_language_path,
)


SEO_SITEMAP_ITEMS = [
    ("pages:home", "daily", "1.0", "templates/pages/index.html"),
    ("pages:skills_page_no_slash", "monthly", "0.8", "templates/pages/index.html"),
    ("pages:projects_page_no_slash", "weekly", "0.7", "templates/pages/index.html"),
    ("pages:about_page_no_slash", "monthly", "0.6", "templates/pages/index.html"),
    ("pages:contact_no_slash", "monthly", "0.7", "templates/pages/index.html"),
]


def build_absolute_site_url(path: str = "") -> str:
    base_url = getattr(settings, "SITE_URL", "").rstrip("/")
    if not path:
        return f"{base_url}/"
    if path.startswith(("http://", "https://")):
        return path
    return f"{base_url}{path if path.startswith('/') else '/' + path}"


def build_sitemap_entries() -> list[dict[str, str]]:
    entries: list[dict[str, str]] = []
    for url_name, changefreq, priority, source_path in SEO_SITEMAP_ITEMS:
        source = settings.BASE_DIR / source_path
        try:
            lastmod = date.fromtimestamp(source.stat().st_mtime).isoformat()
        except OSError:
            lastmod = date.today().isoformat()
        entries.append(
            {
                "loc": build_absolute_site_url(reverse(url_name)),
                "changefreq": changefreq,
                "priority": priority,
                "lastmod": lastmod,
            }
        )
    deutschlive_lastmod = date.fromtimestamp(ROUTE_DATA_PATH.stat().st_mtime).isoformat()
    entries.extend({
        "loc": build_absolute_site_url(vocab_language_path(language)),
        "changefreq": "monthly",
        "priority": "0.6",
        "lastmod": date.fromtimestamp(VOCAB_CONTENT_PATH.stat().st_mtime).isoformat(),
    } for language in VOCAB_LANGUAGES)
    entries.extend(
        {
            "loc": build_absolute_site_url(deutschlive_app_path(path)),
            "changefreq": "monthly",
            "priority": "0.6",
            "lastmod": deutschlive_lastmod,
        }
        for path, route in DEUTSCHLIVE_ROUTES.items() if route["index"]
    )
    for project in Project.objects.filter(published=True).exclude(
        slug__in=INTEGRATED_PROJECT_SLUGS
    ).order_by("sort_order", "title"):
        entries.append({
            "loc": build_absolute_site_url(reverse(
                "pages:project_detail_page_no_slash", kwargs={"project_slug": project.slug}
            )),
            "changefreq": "monthly",
            "priority": "0.7",
            "lastmod": project.updated_at.date().isoformat(),
        })
    return entries


@require_GET
def robots_txt(_request):
    sitemap_url = build_absolute_site_url(reverse("pages:sitemap_xml"))
    host = getattr(settings, "SITE_HOST", "")
    lines = [
        "User-agent: *",
        "Allow: /",
        "",
        f"Sitemap: {sitemap_url}",
    ]
    if host:
        lines.append(f"Host: {host}")
    return HttpResponse("\n".join(lines) + "\n", content_type="text/plain; charset=utf-8")


@require_GET
def security_txt(_request):
    """RFC 9116 contact for security reports; absent until an address is configured."""
    contact = settings.SECURITY_CONTACT_EMAIL
    if not contact:
        raise Http404
    # Build the timestamp per request so the file never expires while it is served.
    expires = timezone.now().astimezone(datetime_timezone.utc) + timedelta(days=180)
    lines = [
        f"Contact: mailto:{contact}",
        f"Expires: {expires:%Y-%m-%dT%H:%M:%SZ}",
        "Preferred-Languages: de, ru, uk",
        f"Canonical: {build_absolute_site_url(reverse('pages:security_txt'))}",
    ]
    return HttpResponse("\n".join(lines) + "\n", content_type="text/plain; charset=utf-8")


@require_GET
def sitemap_xml(_request):
    entries = build_sitemap_entries()
    xml_lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for entry in entries:
        xml_lines.extend(
            [
                "  <url>",
                f"    <loc>{html.escape(entry['loc'])}</loc>",
                f"    <lastmod>{entry['lastmod']}</lastmod>",
                f"    <changefreq>{entry['changefreq']}</changefreq>",
                f"    <priority>{entry['priority']}</priority>",
                "  </url>",
            ]
        )
    xml_lines.append("</urlset>")
    return HttpResponse("\n".join(xml_lines), content_type="application/xml; charset=utf-8")
