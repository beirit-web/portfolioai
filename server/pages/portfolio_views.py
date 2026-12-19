"""Home page, project pages, project API and the Vokabelbox."""

from django.contrib import messages
from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.urls import reverse
from django.utils.cache import patch_vary_headers
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET

from .contact_views import contact_duplicate_submission, contact_rate_limited, store_contact_request
from .forms import ContactRequestForm
from .home_presentation import rendered_home
from .models import Project
from .project_detail import build_project_detail
from .projects_overview import build_projects_overview, projects_presentation_catalog
from .seo import (
    INTEGRATED_PROJECT_SLUGS,
    portfolio_page_metadata,
    portfolio_structured_data,
    structured_data_json,
)
from .seo_views import build_absolute_site_url
from .view_context import (
    build_base_context,
    get_preferred_language,
    maybe_add_idle_timeout_message,
    safe_static_url,
)
from .vokabelbox import page_context as vocab_page_context

PROJECT_COVER_SLUGS = {
    "sprachdienstleistungen", "online-shop", "vertragsgenerator",
    "wohnungssuche-bodensee", "enbt-botanic", "trainer-max",
}
PROJECT_OVERVIEW_IMAGE_SIZES = (
    "(max-width: 47.99rem) calc(100vw - 2rem), "
    "(max-width: 74rem) calc((100vw - 4rem) / 2), "
    "calc((min(100vw, 92rem) - 7rem) / 3)"
)
PROJECT_DETAIL_IMAGE_SIZES = (
    "(max-width: 47.99rem) calc(88.8vw - 2px), "
    "(max-width: 1099px) 17rem, "
    "max(30rem, 34vw)"
)


def serialize_project(project: Project) -> dict:
    from config.asset_redirects import canonical_portfolio_url

    image_url = project.preview_image_url
    live_url = canonical_portfolio_url(project.live_url)
    technologies = project.technology_list
    return {
        "title": project.title,
        "slug": project.slug,
        "shortDescription": project.short_description,
        "description": project.description,
        "text": project.short_description,
        "situation": project.situation,
        "implementation": project.implementation,
        "result": project.result,
        "type": project.category or "Portfolio-Projekt",
        "category": project.category or "Weitere",
        "status": project.status_text,
        "statusCode": project.status,
        "technologies": technologies,
        "features": project.feature_list or technologies,
        "tags": technologies,
        "images": (
            [{"src": image_url, "label": project.image_alt or "Vorschau"}]
            if image_url
            else []
        ),
        "image": image_url,
        "imageAlt": project.image_alt,
        "liveUrl": live_url,
        "href": live_url,
        "githubUrl": project.github_url,
        "githubHref": project.github_url,
        "published": project.published,
        "featured": project.featured,
        "sortOrder": project.sort_order,
    }


def published_portfolio_projects():
    return list(
        Project.objects.filter(published=True)
        .exclude(slug__in=INTEGRATED_PROJECT_SLUGS)
        .order_by("sort_order", "title")
    )


def portfolio_projects_payload(projects):
    items = [dict(serialize_project(project), orderIndex=index) for index, project in enumerate(projects)]
    return {
        "projects": items,
        "featuredProjects": [item for item in items if item["featured"]][:6],
    }


def project_cover_image_preload(slug, *, detail=False):
    if detail:
        catalog = projects_presentation_catalog()
        hero = (catalog or {}).get("detailImages", {}).get(slug, {}).get("hero")
        if hero:
            preload = {"src": hero["src"], "srcset": hero["srcSet"], "sizes": hero["sizes"]}
            # Covers follow the intro. Their eager HTML images are discoverable
            # on mobile; head preloads can select a second source while the
            # initial viewport settles in Chromium.
            preload["media"] = "(min-width: 1100px)"
            return preload
    base = f"/static/images/portfolio-covers/{slug}-cover-v1"
    widths = (480, 640, 768, 960) if detail else (480, 768)
    return {
        "src": f"{base}.webp",
        "srcset": ", ".join([f"{base}-{width}.webp {width}w" for width in widths] + [f"{base}.webp 1254w"]),
        "sizes": PROJECT_DETAIL_IMAGE_SIZES if detail else PROJECT_OVERVIEW_IMAGE_SIZES,
        **({"media": "(min-width: 1100px)"} if detail else {}),
    }


def project_overview_image_preload(projects):
    for project in projects:
        if project.slug in PROJECT_COVER_SLUGS:
            return project_cover_image_preload(project.slug)
        if project.preview_image_url:
            return {"src": project.preview_image_url}
    return None


@require_GET
def projects_api(_request):
    return JsonResponse(portfolio_projects_payload(published_portfolio_projects()))


@require_GET
@never_cache
def vokabelbox(request):
    learner = f"user-{request.user.pk}" if request.user.is_authenticated else "guest"
    context = vocab_page_context(request, get_preferred_language(request))
    response = render(request, "pages/vokabelbox.html", {
        **context,
        "vocab_storage_key": f"sprachservice:vokabelbox:v1:{learner}",
    })
    response["Content-Language"] = context["initial_lang"]
    patch_vary_headers(response, ("Accept-Language",))
    patch_vary_headers(response, ("Cookie",))
    return response


@ensure_csrf_cookie
def home(request, project_slug=None):
    if project_slug == "deutschlive":
        return redirect("/projekte/sprachdienstleistungen/#deutschlive", permanent=True)
    if project_slug == "musikplayer":
        return redirect("/projekte/sprachdienstleistungen/#musikplayer", permanent=True)
    if project_slug == "notenrechner":
        return redirect("/projekte", permanent=True)
    if project_slug == "wetter":
        return redirect("/projekte/enbt-botanic/#wetter", permanent=True)
    if request.path.rstrip("/") == "/wetter":
        return redirect("botanic:weather", permanent=True)
    if project_slug == "vokabelbox":
        return redirect("/projekte/sprachdienstleistungen/#vokabelbox", permanent=True)
    maybe_add_idle_timeout_message(request)
    ctx = build_base_context(request)
    contact_actions = ctx.get("contact_actions", {})
    lang = ctx.get("initial_lang", "de")
    contact_form = ContactRequestForm(request.POST or None, request.FILES or None)
    if request.method == "POST":
        if contact_rate_limited(request):
            return render(request, "429.html", {
                "status_code": 429,
                "error_title": "Zu viele Anfragen",
                "error_message": "Bitte warten Sie kurz und versuchen Sie es danach erneut.",
            }, status=429)
        if contact_form.is_valid():
            if contact_duplicate_submission(contact_form):
                messages.error(request, "Diese Anfrage wurde gerade bereits gesendet.")
                return redirect(f"{reverse('pages:home')}#kontakt")
            store_contact_request(request, contact_form, lang)
            messages.success(
                request,
                "Danke. Ihre Anfrage wurde gespeichert. Ich prüfe sie und melde mich zurück.",
            )
            return redirect(f"{reverse('pages:home')}#kontakt")
        messages.error(request, "Bitte prüfen Sie die markierten Formularfelder.")

    ctx["contact_form"] = contact_form
    route_path = request.path.rstrip("/") or "/"
    ctx["react_route_path"] = route_path
    ctx["react_is_home_route"] = route_path == "/"
    project = Project.objects.filter(slug=project_slug, published=True).first() if project_slug else None
    page_meta = portfolio_page_metadata(
        route_path, build_absolute_site_url, project=project, project_slug=project_slug
    )
    ctx["react_page_meta"] = page_meta
    listed_projects = published_portfolio_projects() if route_path == "/projekte" else ()
    ctx["portfolio_structured_data_json"] = structured_data_json(
        portfolio_structured_data(page_meta, build_absolute_site_url, project, listed_projects)
    )

    ctx["react_home_config"] = {
        "pageMeta": page_meta,
        "contactApiUrl": reverse("pages:contact_request_api"),
        "logoUrl": safe_static_url("images/beirit-web-logo-160.webp"),
        "logoSmallUrl": safe_static_url("images/beirit-web-logo-160.webp"),
        "logoLargeUrl": safe_static_url("images/beirit-web-logo-320.webp"),
        "projectsApiUrl": reverse("pages:projects_api"),
        "loginUrl": reverse("pages:login"),
        "isAuthenticated": request.user.is_authenticated,
        "registerUrl": reverse("pages:register"),
        "profileUrl": reverse("pages:profile"),
        "logoutUrl": reverse("pages:logout"),
    }
    ctx["react_is_project_detail"] = bool(project_slug)
    if route_path == "/":
        catalog = projects_presentation_catalog()
        if catalog:
            locale = catalog["locales"].get(lang, catalog["locales"]["de"])
            ctx["home_hero"] = locale.get("hero")
            ctx["home_main_html"] = rendered_home(lang)
            if ctx["home_main_html"]:
                chrome = build_projects_overview([], lang, ctx["react_home_config"], catalog)
                for item in chrome["nav"]:
                    item["active"] = item["href"] == "/"
                ctx["home_chrome"] = chrome
    if project_slug in PROJECT_COVER_SLUGS:
        ctx["react_project_image_preload"] = project_cover_image_preload(project_slug, detail=True)
    if project:
        ctx["project_detail"] = build_project_detail(serialize_project(project), lang, ctx["react_home_config"])
    if route_path == "/projekte":
        ctx["react_home_config"]["initialProjects"] = portfolio_projects_payload(listed_projects)["projects"]
        ctx["react_project_image_preload"] = project_overview_image_preload(listed_projects)
        ctx["projects_overview"] = build_projects_overview(
            ctx["react_home_config"]["initialProjects"], lang, ctx["react_home_config"]
        )

    return render(request, "pages/index.html", ctx)
