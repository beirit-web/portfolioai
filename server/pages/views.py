import hashlib
import logging
from datetime import timedelta
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from django.conf import settings
from django.contrib import messages
from django.contrib.auth import login, logout
from django.contrib.auth.decorators import login_required
from django.contrib.auth.models import User
from django.core.cache import cache
from django.db import transaction
from django.forms import ValidationError
from django.http import Http404, HttpResponse, JsonResponse
from django.shortcuts import redirect, render
from django.templatetags.static import static
from django.urls import reverse
from django.utils import timezone
from django.utils.cache import patch_vary_headers
from django.utils.encoding import force_str
from django.utils.http import url_has_allowed_host_and_scheme, urlsafe_base64_decode
from django.utils.translation import override
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.debug import sensitive_post_parameters
from django.views.decorators.http import require_GET, require_POST, require_http_methods

from lessons.models import UserProfile as LearningUserProfile
from pages.modules.mail import send_contact_notification_email
from pages.modules.tokens import email_verification_token_generator

from .account_i18n import account_text_lazy as account_copy
from .auth_session import (
    SESSION_GENERATION_SESSION_KEY,
    SESSION_IDLE_TIMEOUT_REASON,
    check_authenticated_session,
    get_remaining_session_seconds,
    get_session_idle_timeout_seconds,
    initialize_authenticated_session,
    touch_user_activity,
)
from .forms import ContactRequestForm, DeleteAccountForm, LoginForm, RegistrationForm, UserAccountForm
from .home_presentation import rendered_home
from .local_activation import (
    LocalActivationForm,
    SESSION_KEY as LOCAL_ACTIVATION_SESSION_KEY,
    activate_local_account,
    issue_local_activation,
    local_activation_enabled,
    local_activation_login_url,
    pending_local_activation,
)
from .login_security import clear_login_attempts
from .models import ChatMessage, Profile, Project
from .project_detail import build_project_detail
from .projects_overview import build_projects_overview, projects_presentation_catalog
from .seo import (
    INTEGRATED_PROJECT_SLUGS,
    imprint_page_metadata,
    legal_page_metadata,
    login_page_metadata,
    portfolio_page_metadata,
    portfolio_structured_data,
    privacy_page_metadata,
    structured_data_json,
)
from .seo_views import build_absolute_site_url
from .verification import pending_account_for_credentials, send_pending_account_verification
from .vokabelbox import page_context as vocab_page_context

logger = logging.getLogger(__name__)


INTRO_CLIENT_COOKIE = "beirit_client_id"
INTRO_VIDEO_COOLDOWN = timedelta(hours=24)
PROJECT_COVER_SLUGS = {
    "sprachdienstleistungen", "online-shop", "vertragsgenerator",
    "wohnungssuche-bodensee", "notenrechner", "enbt-botanic",
}
PROJECT_OVERVIEW_IMAGE_SIZES = (
    "(max-width: 47.99rem) calc(100vw - 2rem), "
    "(max-width: 74rem) calc((100vw - 4rem) / 2), "
    "calc((min(100vw, 92rem) - 7rem) / 3)"
)

PROJECT_DETAIL_IMAGE_SIZES = (
    "(max-width: 47.99rem) calc(88.8vw - 2px), "
    "(max-width: 1099px) 93vw, "
    "calc((100vw - clamp(2rem, 7vw, 12rem) - clamp(1rem, 2vw, 1.5rem)) / 2.15)"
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
        "status": project.status_label or project.get_status_display(),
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


def safe_static_url(path: str, fallback_path: str | None = None) -> str:
    try:
        return static(path)
    except ValueError:
        fallback = fallback_path or path
        logger.warning("Static manifest entry missing for %s; using %s", path, fallback)
        return f"{settings.STATIC_URL.rstrip('/')}/{fallback.lstrip('/')}"


def store_contact_request(request, contact_form: ContactRequestForm, lang: str) -> str:
    name = contact_form.cleaned_data["name"].strip()
    email = contact_form.cleaned_data["email"].strip()
    subject = contact_form.cleaned_data["subject"].strip()
    message_text = contact_form.cleaned_data["message"].strip()
    client_hash = get_client_fingerprint(request) or hashlib.sha256(
        f"{email}|{name}".encode("utf-8", errors="ignore")
    ).hexdigest()
    stored_text = (
        f"Kontaktformular Beirit Web\n"
        f"Name: {name}\n"
        f"E-Mail: {email}\n"
        f"Betreff: {subject}\n\n"
        f"{message_text}"
    )
    ChatMessage.objects.create(
        lang=lang,
        user=request.user if request.user.is_authenticated else None,
        contact_email=email,
        client_hash=client_hash,
        text=stored_text,
        privacy_consent_at=timezone.now(),
        privacy_consent_version=getattr(settings, "PRIVACY_CONSENT_VERSION", ""),
    )
    if request.user.is_authenticated:
        profile, _ = Profile.objects.get_or_create(user=request.user)
        profile.privacy_consent_at = timezone.now()
        profile.privacy_consent_version = getattr(settings, "PRIVACY_CONSENT_VERSION", "")
        profile.privacy_consent_source = "contact_form"
        profile.save(update_fields=["privacy_consent_at", "privacy_consent_version", "privacy_consent_source"])
    send_contact_notification_email(
        name=name,
        email=email,
        subject=subject,
        message=message_text,
        text_body=stored_text,
    )
    return stored_text


def _contact_rate_key(request) -> str:
    return f"contact-rate:{get_client_fingerprint(request) or 'anonymous'}"


def _contact_duplicate_key(contact_form: ContactRequestForm) -> str:
    email = (contact_form.cleaned_data.get("email") or "").strip().lower()
    message = (contact_form.cleaned_data.get("message") or "").strip()
    subject = (contact_form.cleaned_data.get("subject") or "").strip()
    digest = hashlib.sha256(f"{email}|{subject}|{message}".encode("utf-8", errors="ignore")).hexdigest()
    return f"contact-duplicate:{digest}"


def contact_rate_limited(request) -> bool:
    key = _contact_rate_key(request)
    attempts = int(cache.get(key, 0) or 0)
    limit = int(getattr(settings, "CONTACT_RATE_LIMIT_COUNT", 5))
    timeout = int(getattr(settings, "CONTACT_RATE_LIMIT_SECONDS", 15 * 60))
    if attempts >= limit:
        logger.warning(
            "Contact form rate limit exceeded fingerprint=%s ua=%s",
            (get_client_fingerprint(request) or "")[:16],
            (request.META.get("HTTP_USER_AGENT") or "")[:120],
        )
        return True
    cache.set(key, attempts + 1, timeout=timeout)
    return False


def contact_duplicate_submission(contact_form: ContactRequestForm) -> bool:
    key = _contact_duplicate_key(contact_form)
    timeout = int(getattr(settings, "CONTACT_DUPLICATE_WINDOW_SECONDS", 120))
    return not cache.add(key, "1", timeout=timeout)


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
    patch_vary_headers(response, ("Accept-Language", "Cookie"))
    return response


@ensure_csrf_cookie
def home(request, project_slug=None):
    if project_slug == "deutschlive":
        return redirect("/projekte/sprachdienstleistungen/#deutschlive", permanent=True)
    if project_slug == "musikplayer":
        return redirect("/projekte/sprachdienstleistungen/#musikplayer", permanent=True)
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
        "weatherSearchesUrl": reverse("pages:weather_searches"),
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


@require_POST
@csrf_protect
def contact_request_api(request):
    lang = get_preferred_language(request)
    if contact_rate_limited(request):
        return JsonResponse(
            {
                "ok": False,
                "message": "Bitte warten Sie kurz, bevor Sie erneut senden.",
                "errors": {},
            },
            status=429,
        )
    contact_form = ContactRequestForm(request.POST, request.FILES)
    if contact_form.is_valid():
        if contact_duplicate_submission(contact_form):
            return JsonResponse(
                {
                    "ok": False,
                    "message": "Diese Anfrage wurde gerade bereits gesendet.",
                    "errors": {},
                },
                status=429,
            )
        store_contact_request(request, contact_form, lang)
        return JsonResponse(
            {
                "ok": True,
                "message": "Danke. Ihre Nachricht wurde gespeichert. Ich melde mich, sobald ich sie gelesen habe.",
            }
        )
    return JsonResponse(
        {
            "ok": False,
            "message": "Bitte prüfen Sie die markierten Formularfelder.",
            "errors": contact_form.errors.get_json_data(),
        },
        status=400,
    )


def womens_day(request):
    context = build_base_context(request)
    context["back_home_href"] = reverse("pages:home")
    context["back_home_label"] = (
        "Zur Startseite"
        if get_preferred_language(request) == "de"
        else "На главную"
    )
    return render(request, "pages/weltfrauentag.html", context)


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


@require_http_methods(["GET", "POST"])
@never_cache
@csrf_protect
@sensitive_post_parameters("password1", "password2")
def register(request):
    already_logged_in = request.user.is_authenticated
    next_url = get_safe_login_redirect(request) if request.POST.get("next") or request.GET.get("next") else ""
    if request.method == "POST":
        form = RegistrationForm(request.POST, request.FILES)
        try:
            if form.is_valid():
                with transaction.atomic():
                    user = form.save()
                    if not send_pending_account_verification(user, next_url=next_url, request=request):
                        raise ValidationError(
                            account_copy("Bestätigungs-E-Mail konnte gerade nicht versendet werden. Bitte später erneut versuchen.")
                        )
                reg_msg = (
                    account_copy("Ihr Konto wurde gespeichert. Bitte aktivieren Sie es mit Ihrem Aktivierungscode.")
                    if local_activation_enabled(request) else
                    account_copy("Bitte bestätigen Sie Ihre E-Mail-Adresse über den Link in der E-Mail. Erst danach ist Ihr Konto aktiv.")
                )
                messages.success(request, reg_msg)
                login_url = reverse("pages:login")
                login_params = {"email": user.email}
                if next_url:
                    login_params["next"] = next_url
                return redirect(f"{login_url}?{urlencode(login_params)}")
        except ValidationError as exc:
            form.add_error(None, exc.message or str(exc) or account_copy("Ungültige Eingabe."))
        except Exception as exc:
            logger.error("Registration failed: %s", exc, exc_info=True)
            form.add_error(
                None,
                account_copy("Registrierung gerade nicht möglich. Bitte später erneut versuchen."),
            )
    else:
        form = RegistrationForm()
    context = build_base_context(request)
    context["form"] = form
    context["already_logged_in"] = already_logged_in
    context["registration_next"] = next_url
    context["local_activation_available"] = local_activation_enabled(request)
    return render(request, "pages/register.html", context)


@require_GET
@never_cache
def verify_email(request, uidb64, token):
    next_url = get_safe_login_redirect(request)
    with transaction.atomic():
        try:
            user_id = force_str(urlsafe_base64_decode(uidb64))
            user = User.objects.select_for_update().get(
                pk=user_id, is_active=False, profile__email_verification_pending=True,
            )
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            user = None

        if not user or not email_verification_token_generator.check_token(user, token):
            messages.error(
                request,
                account_copy("Der Bestätigungslink ist ungültig oder abgelaufen. Bitte fordern Sie eine neue Bestätigungs-E-Mail an."),
            )
            resend_url = reverse("pages:verification_resend")
            if request.GET.get("next"):
                resend_url += "?" + urlencode({"next": next_url})
            return redirect(resend_url)

        Profile.objects.filter(user=user).update(email_verification_pending=False)
        user.is_active = True
        user.save(update_fields=["is_active"])
        LearningUserProfile.objects.update_or_create(user=user, defaults={"email_verified": True})
    cache.delete("footer_user_stats_v2")
    login(request, user, backend="pages.authentication.EmailOrUsernameBackend")
    initialize_authenticated_session(request, user, reset_activity=True)
    messages.success(
        request,
        account_copy("Ihre E-Mail-Adresse wurde bestätigt. Sie sind jetzt eingeloggt."),
    )
    response = redirect(next_url)
    if urlsplit(next_url).path.startswith("/deutschlive/"):
        from lessons.views import _set_auth_token

        _set_auth_token(response, user)
    return response


def build_session_response_payload(request, authenticated: bool, reason: str = "") -> dict:
    login_url = reverse("pages:login")
    login_target = login_url
    login_params = {}
    if reason == SESSION_IDLE_TIMEOUT_REASON:
        login_target = reverse("pages:home")
        login_params["reason"] = "idle"

    current_path = request.get_full_path()
    if login_target == login_url and current_path and request.path != login_url:
        login_params["next"] = current_path

    if login_params:
        login_target = f"{login_target}?{urlencode(login_params)}"

    payload = {
        "authenticated": authenticated,
        "idleTimeoutSeconds": get_session_idle_timeout_seconds(),
        "loginUrl": login_target,
    }
    if reason:
        payload["reason"] = reason
    return payload


def maybe_add_idle_timeout_message(request) -> None:
    if request.method != "GET":
        return
    if request.GET.get("reason") != "idle":
        return

    lang = get_preferred_language(request)
    timeout_minutes = max(1, get_session_idle_timeout_seconds() // 60)
    with override(lang):
        message = account_copy(
            "Sie wurden nach %(minutes)s Minuten Inaktivität automatisch auf allen Geräten abgemeldet."
        ) % {"minutes": timeout_minutes}
    messages.warning(request, message)


def get_safe_login_redirect(request) -> str:
    candidate = (
        (request.POST.get("next") if request.method == "POST" else None)
        or request.GET.get("next")
        or ""
    ).strip()

    if candidate and url_has_allowed_host_and_scheme(
        candidate,
        allowed_hosts={request.get_host()},
        require_https=request.is_secure(),
    ):
        return candidate

    return reverse("pages:home")


def account_login_redirect(request, user):
    target = get_safe_login_redirect(request)
    if local_activation_enabled(request) and not (request.POST.get("next") or request.GET.get("next")):
        target = reverse("pages:profile")
    if local_activation_enabled(request) and urlsplit(target).path.startswith("/wohnungssuche/"):
        parsed = urlsplit(target)
        query = dict(parse_qsl(parsed.query))
        query["accountLogin"] = "1"
        target = urlunsplit(parsed._replace(query=urlencode(query)))
    response = redirect(target)
    if urlsplit(target).path.startswith("/deutschlive/"):
        from lessons.views import _set_auth_token

        _set_auth_token(response, user)
    return response


@never_cache
@sensitive_post_parameters("password", "activation_code")
def login_view(request):
    if request.user.is_authenticated:
        return account_login_redirect(request, request.user)
    maybe_add_idle_timeout_message(request)
    next_url = get_safe_login_redirect(request) if request.POST.get("next") or request.GET.get("next") else ""
    pending = pending_local_activation(request)
    activation_form = LocalActivationForm()
    action = request.POST.get("action", "login")
    if request.method == "POST" and action == "cancel_local_activation" and local_activation_enabled(request):
        request.session.pop(LOCAL_ACTIVATION_SESSION_KEY, None)
        return redirect(f"{reverse('pages:login')}?{urlencode({'next': next_url})}" if next_url else reverse("pages:login"))
    if request.method == "POST" and action == "activate_local" and local_activation_enabled(request):
        activation_form = LocalActivationForm(request.POST)
        if activation_form.is_valid():
            activated, explanation = activate_local_account(request, activation_form.cleaned_data["activation_code"])
            if activated:
                clear_login_attempts(request)
                messages.success(request, explanation)
                return redirect(local_activation_login_url(request, pending[0], next_url=next_url or pending[1]["next_url"]))
            activation_form.add_error("activation_code", explanation)
    login_data = request.POST if request.method == "POST" and action == "login" and not pending else None
    form = LoginForm(request, data=login_data)
    if pending:
        form.initial["username"] = pending[0].email
        form.fields["username"].widget.attrs.pop("autofocus", None)
    if login_data is not None and form.is_valid():
        user = form.get_user()
        login(request, user)
        clear_login_attempts(request)
        initialize_authenticated_session(request, user, reset_activity=True)
        request.session.set_expiry(0)
        login_msg = account_copy("Login erfolgreich. Willkommen zurück!")
        messages.success(request, login_msg)
        return account_login_redirect(request, user)
    if login_data is not None and local_activation_enabled(request):
        unconfirmed = pending_account_for_credentials(request.POST.get("username"), request.POST.get("password"))
        if unconfirmed:
            issue_local_activation(request, unconfirmed, next_url=next_url)
            messages.info(request, account_copy("Öffnen Sie /examplemail im selben Browser. Geben Sie den dort angezeigten Aktivierungscode hier ein."))
            return redirect(local_activation_login_url(request, unconfirmed, next_url=next_url))
    context = build_base_context(request)
    context["form"] = form
    context["login_next"] = get_safe_login_redirect(request) if request.POST.get("next") or request.GET.get("next") else ""
    context["login_meta"] = login_page_metadata(request, build_absolute_site_url)
    context["local_activation_available"] = local_activation_enabled(request)
    context["local_activation_pending"] = bool(pending)
    context["activation_form"] = activation_form
    if pending:
        context["activation_email"] = pending[0].email
    response = render(request, "pages/login.html", context)
    response["X-Robots-Tag"] = context["login_meta"]["robots"]
    return response


@require_http_methods(["GET", "POST"])
@csrf_protect
@never_cache
def logout_view(request):
    target = get_safe_login_redirect(request)
    if request.method == "GET":
        context = build_base_context(request)
        context["logout_next"] = target
        return render(request, "registration/logout_confirm.html", context)
    logout(request)
    response = redirect(target)
    response.delete_cookie("learning_auth_token", samesite="Lax")
    return response


@require_GET
@never_cache
def session_status_api(request):
    if not request.user.is_authenticated:
        return JsonResponse(
            build_session_response_payload(request, authenticated=False),
            status=401,
        )

    session_state = check_authenticated_session(request)
    if session_state and not session_state.valid:
        logout(request)
        return JsonResponse(
            build_session_response_payload(
                request,
                authenticated=False,
                reason=session_state.reason,
            ),
            status=401,
        )

    profile = initialize_authenticated_session(request, request.user)
    payload = build_session_response_payload(request, authenticated=True)
    payload["expiresInSeconds"] = get_remaining_session_seconds(profile)
    return JsonResponse(payload)


@require_POST
@csrf_protect
@never_cache
def session_activity_api(request):
    if not request.user.is_authenticated:
        return JsonResponse(
            build_session_response_payload(request, authenticated=False),
            status=401,
        )

    session_state = check_authenticated_session(request)
    if session_state and not session_state.valid:
        logout(request)
        return JsonResponse(
            build_session_response_payload(
                request,
                authenticated=False,
                reason=session_state.reason,
            ),
            status=401,
        )

    profile = touch_user_activity(request.user)
    request.session[SESSION_GENERATION_SESSION_KEY] = int(profile.session_generation or 0)
    payload = build_session_response_payload(request, authenticated=True)
    payload["expiresInSeconds"] = get_remaining_session_seconds(profile)
    return JsonResponse(payload)


@login_required
@csrf_protect
@require_http_methods(["GET", "POST"])
@never_cache
@sensitive_post_parameters("password")
def delete_account(request):
    """
    Ermöglicht angemeldeten Nutzer:innen, ihr Konto selbst zu löschen.
    """
    form = DeleteAccountForm(request.user, request.POST if request.method == "POST" else None)
    if request.method == "POST" and form.is_valid():
        user_id = request.user.pk
        with transaction.atomic():
            User.objects.filter(pk=user_id).delete()
        logout(request)
        cache.delete("footer_user_stats_v2")
        messages.success(request, account_copy("Ihr Konto wurde endgültig gelöscht."))
        response = redirect("pages:home")
        response.delete_cookie("learning_auth_token", samesite="Lax")
        return response
    context = build_base_context(request)
    context["form"] = form
    return render(request, "pages/delete_account.html", context)


@require_GET
def contact_action_redirect(request, action):
    # Contact is offered through the form; runtime settings must not expose
    # private recipients or telephone numbers through legacy redirect URLs.
    raise Http404("Contact action unavailable")


def build_contact_details(user=None):
    """
    Liefert bewusst keine sensiblen Kontaktdaten für das DOM.
    """
    return {
        "email": "",
        "phone_signal": "",
        "phone_landline": "",
        "availability": "",
        "region": "",
    }


def _sanitize_phone(value: str) -> str:
    return str(value or "").replace(" ", "").replace("-", "")


def build_imprint_details() -> dict[str, object]:
    """Only fictional provider data may appear in the legal examples."""
    site_config = {
        "owner_name": "Max Mustermann",
        "business_name": "Beirit Web",
        "street": "Musterstraße 1",
        "postal_code": "12345",
        "city": "Musterstadt",
        "country": "Deutschland",
        "email": "max.mustermann@example.com",
    }
    value = lambda key: str(site_config.get(key, "") or "").strip()
    street_address = value("street")
    postal_code = value("postal_code")
    phone = value("phone")
    activity_items = [
        item.strip() for item in value("activity").split(";") if item.strip()
    ]
    tax_notice_lines = [
        f"{item.strip()}."
        for item in value("tax_notice").split(".")
        if item.strip()
    ]
    return {
        "business_name": value("business_name"),
        "owner_name": value("owner_name"),
        "responsible_person": value("responsible_person") or value("owner_name"),
        "business_type": value("legal_form"),
        "street_address": street_address,
        "street_is_placeholder": not street_address,
        "postal_code": postal_code,
        "postal_is_placeholder": not postal_code,
        "city": value("city"),
        "country": value("country"),
        "email": value("email"),
        "phone": phone,
        "phone_href": _sanitize_phone(phone),
        "activity_items": activity_items,
        "tax_notice_lines": tax_notice_lines,
        "tax_id": value("tax_id"),
        "trade_authority": value("register_authority"),
        "registration_date": value("register_date"),
        "activity_start_date": value("business_start_date"),
        "register_name": value("register_name"),
        "register_number": value("register_number"),
        "vat_id": value("vat_id"),
        "economic_id": value("economic_id"),
        "supervisory_authority": value("supervisory_authority"),
        "dispute_resolution_notice": value("dispute_resolution_notice"),
        "has_address": bool(street_address or postal_code or value("city")),
    }


def build_contact_actions(user=None):
    """Personal contact targets are not published, including for signed-in users."""
    return {}


def build_chat_contacts(user=None):
    return []


def get_preferred_language(request):
    """
    Wählt Deutsch, Russisch oder Ukrainisch nach Browser-Sprache.
    """
    header = (request.META.get("HTTP_ACCEPT_LANGUAGE") or "").lower()
    languages = [entry.split(";", 1)[0].strip()[:2] for entry in header.split(",")]
    for lang in languages:
        if lang in {"de", "ru", "uk"}:
            return lang
    return "de"


def get_client_fingerprint(request):
    """
    Build a stable hash per client without storing identifiable data.
    Uses IP (first in X-Forwarded-For), user agent and session key.
    """
    try:
        addr = request.META.get(
            "HTTP_X_FORWARDED_FOR") or request.META.get("REMOTE_ADDR") or ""
        if "," in addr:
            addr = addr.split(",")[0].strip()
        ua = request.META.get("HTTP_USER_AGENT", "")
        if not request.session.session_key:
            request.session.save()
        session_id = request.session.session_key or ""
        raw = f"{addr}|{ua}|{session_id}".strip()
        if not raw:
            return None
        return hashlib.sha256(raw.encode("utf-8", errors="ignore")).hexdigest()
    except Exception as exc:
        logger.debug("Fingerprint unavailable: %s", exc, exc_info=True)
        return None


@never_cache
@sensitive_post_parameters("account-current_password")
@csrf_protect
@login_required
@require_http_methods(["GET", "POST"])
def profile_page(request):
    """Edit the demo account without the former client workspace."""
    profile, _ = Profile.objects.get_or_create(user=request.user)
    form = UserAccountForm(instance=request.user, prefix="account")
    if request.method == "POST":
        if request.POST.get("image-remove_image") == "on":
            profile.image_data = None
            profile.image_mime = ""
            profile.image_name = ""
            profile.save(update_fields=["image_data", "image_mime", "image_name"])
            return redirect(request.get_full_path())
        form = UserAccountForm(request.POST, instance=request.user, prefix="account")
        if form.is_valid():
            user = form.save(commit=False)
            from .email_change import request_email_change
            if form.email_changed and not request_email_change(user, form.cleaned_data["email"]):
                form.add_error(None, account_copy("Die Bestätigungs-E-Mail konnte nicht versendet werden. Bitte versuchen Sie es später erneut."))
            else:
                # SMTP delivery can take long enough for another request to
                # reset the password or confirm an address change.
                user.save(update_fields=["first_name", "last_name"])
                messages.success(request, account_copy("Bitte bestätigen Sie die neue E-Mail-Adresse. Bis dahin bleibt Ihre bisherige Adresse gültig.") if form.email_changed else account_copy("Ihre Kontodaten wurden aktualisiert."))
                return redirect(request.get_full_path())
    return render(request, "pages/profile.html", {
        **build_base_context(request), "profile": profile, "account_form": form,
    })


def build_base_context(request) -> dict:
    return {
        "account_mail_is_console": settings.EMAIL_BACKEND == "django.core.mail.backends.console.EmailBackend",
        "site_url": settings.SITE_URL,
        "profile_image_url": settings.PROFILE_IMAGE_URL,
        "initial_lang": get_preferred_language(request),
        "contact_details": build_contact_details(request.user),
        "contact_actions": build_contact_actions(request.user),
        "chat_contacts": build_chat_contacts(request.user),
        "contact_visible": request.user.is_authenticated,
        "imprint": build_imprint_details(),
    }
