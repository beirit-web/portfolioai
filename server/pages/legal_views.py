"""Legal texts, manual and other standalone pages."""

from django.conf import settings
from django.http import Http404, HttpResponse
from django.shortcuts import redirect, render
from django.utils.cache import patch_vary_headers

from .seo import imprint_page_metadata, legal_page_metadata, privacy_page_metadata
from .seo_views import build_absolute_site_url
from .view_context import build_base_context
from .womens_day import TEXTS


def womens_day(request):
    context = build_base_context(request)
    context["nav_meta"] = imprint_page_metadata(context["initial_lang"], build_absolute_site_url)
    context["initial_lang"] = context["nav_meta"]["language"]
    context["texts"] = TEXTS[context["initial_lang"]]
    response = render(request, "pages/weltfrauentag.html", context)
    response["Content-Language"] = context["initial_lang"]
    patch_vary_headers(response, ("Accept-Language",))
    return response


def manual(request):
    manual_path = settings.SERVER_DIR / "assets" / "files" / "handbuch.html"
    try:
        return HttpResponse(manual_path.read_text(encoding="utf-8"), content_type="text/html; charset=utf-8")
    except FileNotFoundError as exc:
        raise Http404("Handbuchdatei nicht gefunden.") from exc


def legal(request):
    context = build_base_context(request)
    context["legal_meta"] = legal_page_metadata(context["initial_lang"], build_absolute_site_url)
    context["initial_lang"] = context["legal_meta"]["language"]
    response = render(request, "pages/rechtliches.html", context)
    response["Content-Language"] = context["initial_lang"]
    response["X-Robots-Tag"] = context["legal_meta"]["robots"]
    patch_vary_headers(response, ("Accept-Language",))
    return response


def privacy(request):
    context = build_base_context(request)
    context["privacy_meta"] = privacy_page_metadata(context["initial_lang"], build_absolute_site_url)
    context["initial_lang"] = context["privacy_meta"]["language"]
    response = render(request, "pages/datenschutz.html", context)
    response["Content-Language"] = context["initial_lang"]
    response["X-Robots-Tag"] = context["privacy_meta"]["robots"]
    patch_vary_headers(response, ("Accept-Language",))
    return response


def imprint(request):
    context = build_base_context(request)
    context["imprint_meta"] = imprint_page_metadata(context["initial_lang"], build_absolute_site_url)
    context["initial_lang"] = context["imprint_meta"]["language"]
    response = render(request, "pages/impressum.html", context)
    response["Content-Language"] = context["initial_lang"]
    response["X-Robots-Tag"] = context["imprint_meta"]["robots"]
    patch_vary_headers(response, ("Accept-Language",))
    return response


def donate(request):
    """Keep old donation bookmarks usable without exposing the hidden page."""
    return redirect("pages:projects_page_no_slash")
