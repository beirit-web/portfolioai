"""Page, accounts and read-only listings of the housing search demo."""

from pathlib import Path
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.forms import ValidationError
from django.http import Http404, HttpResponse, JsonResponse
from django.template.loader import render_to_string
from django.urls import reverse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .housing_api import housing_authenticated_user, housing_json_body, make_housing_auth_token
from .local_activation import (
    issue_local_activation,
    local_activation_enabled,
    local_activation_login_url,
    local_registration_payload,
    pending_local_activation,
)
from .login_security import clear_login_attempts
from .zweifaktor import ANTWORT_APP, ablauf as zweifaktor_ablauf
from .verification import (
    account_email_delivery_mode,
    pending_account_for_credentials,
    send_pending_account_verification,
)


HOUSING_SPA_INDEX = Path(settings.BASE_DIR) / "assets" / "portfolio" / "wohnungssuche" / "index.html"
HOUSING_SEARCH_SOURCE_LINKS = [
    {
        "id": "saved-search-immowelt-landkreis-konstanz",
        "title": "Immowelt-Suchseite Landkreis Konstanz",
        "city": "Radolfzell",
        "rooms": None,
        "living_area": None,
        "cold_rent": None,
        "warm_rent": None,
        "source_name": "Immowelt",
        "source_type": "manual",
        "import_method": "manual",
        "source_permission_status": "manual_only",
        "source_url": "https://www.immowelt.de/suche/462771/wohnungen/mieten",
        "external_offer_id": "",
        "imported_at": "2026-07-26T00:00:00+02:00",
        "last_verified_at": None,
        "is_demo": False,
        "is_manual": True,
        "is_verified": False,
        "listing_kind": "search_page",
        "published_at": "2026-07-26T00:00:00+02:00",
        "status": "review",
        "social_housing": False,
        "wbs_required": False,
        "private_landlord": False,
        "balcony": False,
        "fitted_kitchen": False,
        "elevator": False,
        "original_url": "https://www.immowelt.de/suche/462771/wohnungen/mieten",
        "description": "Manuell gespeicherter Link auf eine Angebotsuebersicht. Nicht automatisch ausgelesen und nicht auf Aktualitaet geprueft.",
        "scores": [],
    },
    {
        "id": "saved-search-immowelt-konstanz",
        "title": "Immowelt-Suchseite Konstanz",
        "city": "Konstanz",
        "rooms": None,
        "living_area": None,
        "cold_rent": None,
        "warm_rent": None,
        "source_name": "Immowelt",
        "source_type": "manual",
        "import_method": "manual",
        "source_permission_status": "manual_only",
        "source_url": "https://www.immowelt.at/suche/ausland/mieten/wohnung/baden-wurttemberg/konstanz-78462/ad08de6010",
        "external_offer_id": "",
        "imported_at": "2026-07-26T00:00:00+02:00",
        "last_verified_at": None,
        "is_demo": False,
        "is_manual": True,
        "is_verified": False,
        "listing_kind": "search_page",
        "published_at": "2026-07-26T00:00:00+02:00",
        "status": "review",
        "social_housing": False,
        "wbs_required": False,
        "private_landlord": True,
        "balcony": False,
        "fitted_kitchen": False,
        "elevator": False,
        "original_url": "https://www.immowelt.at/suche/ausland/mieten/wohnung/baden-wurttemberg/konstanz-78462/ad08de6010",
        "description": "Manuell gespeicherter Link auf eine Angebotsuebersicht. Nicht automatisch ausgelesen und nicht auf Aktualitaet geprueft.",
        "scores": [],
    },
    {
        "id": "saved-search-kleinanzeigen-konstanz",
        "title": "Kleinanzeigen-Suchseite Konstanz",
        "city": "Konstanz",
        "rooms": None,
        "living_area": None,
        "cold_rent": None,
        "warm_rent": None,
        "source_name": "Kleinanzeigen",
        "source_type": "manual",
        "import_method": "manual",
        "source_permission_status": "manual_only",
        "source_url": "https://www.kleinanzeigen.de/s-wohnung-mieten/konstanz/c203l9386",
        "external_offer_id": "",
        "imported_at": "2026-07-26T00:00:00+02:00",
        "last_verified_at": None,
        "is_demo": False,
        "is_manual": True,
        "is_verified": False,
        "listing_kind": "search_page",
        "published_at": "2026-07-26T00:00:00+02:00",
        "status": "review",
        "social_housing": False,
        "wbs_required": False,
        "private_landlord": False,
        "balcony": False,
        "fitted_kitchen": False,
        "elevator": False,
        "original_url": "https://www.kleinanzeigen.de/s-wohnung-mieten/konstanz/c203l9386",
        "description": "Manuell gespeicherter Link auf eine Angebotsuebersicht. Nicht automatisch ausgelesen und nicht auf Aktualitaet geprueft.",
        "scores": [],
    },
]


@never_cache
def housing_spa(request, section=None):
    if section is not None and section not in {
        "dashboard", "apartments", "search-profiles", "sources",
        # Old bookmarks of the removed notifications page open the dashboard.
        "saved", "notifications", "information", "login", "register",
    }:
        raise Http404("Wohnungssuche page not found.")
    if not HOUSING_SPA_INDEX.exists():
        raise Http404("Wohnungssuche build not found.")
    # The built page gets the Christmas decoration of the other projects before its end.
    source = HOUSING_SPA_INDEX.read_text(encoding="utf-8")
    christmas = render_to_string("partials/christmas.html", {"header": ".mobile-menu-button"}, request=request)
    content, body_end, rest = source.rpartition("</body>")
    response = HttpResponse(content + christmas + body_end + rest if body_end else source, content_type="text/html; charset=utf-8")
    response["X-Robots-Tag"] = "noindex, nofollow, noarchive"
    return response


@csrf_exempt
@require_POST
def housing_register_api(request):
    data, error = housing_json_body(request)
    if error:
        return error

    username = data.get("username", "")
    email = data.get("email", "")
    password = data.get("password", "")
    password_confirm = data.get("password_confirm", "")
    errors: dict[str, list[str]] = {}

    for key, value in (("username", username), ("email", email), ("password", password), ("password_confirm", password_confirm)):
        if not isinstance(value, str) or not value.strip():
            errors[key] = ["Dieses Textfeld ist erforderlich."]
    if errors:
        return JsonResponse({"errors": errors}, status=400)
    username = User.normalize_username(username.strip())
    email = email.strip().lower()
    for key, value in (("username", username), ("email", email)):
        try:
            User._meta.get_field(key).clean(value, None)
        except ValidationError as exc:
            errors[key] = list(exc.messages)
    if User.objects.filter(Q(username__iexact=username) | Q(email__iexact=username)).exists():
        errors["username"] = ["Dieser Nutzername ist bereits vergeben."]
    if User.objects.filter(Q(email__iexact=email) | Q(username__iexact=email)).exists():
        errors["email"] = ["Diese E-Mail wird bereits verwendet."]
    if password != password_confirm:
        errors["password_confirm"] = ["Die Passwoerter stimmen nicht ueberein."]
    try:
        validate_password(password, user=User(username=username, email=email))
    except ValidationError as exc:
        errors["password"] = list(exc.messages)

    if errors:
        return JsonResponse({"errors": errors}, status=400)

    confirmation_next = "/wohnungssuche/dashboard" if local_activation_enabled(request) else "/wohnungssuche/login"
    try:
        with transaction.atomic():
            user = User.objects.create_user(username=username, email=email, password=password, is_active=False)
            if not send_pending_account_verification(user, next_url=confirmation_next, request=request):
                raise ValidationError("Bestätigungs-E-Mail konnte gerade nicht versendet werden. Bitte später erneut versuchen.")
    except IntegrityError:
        return JsonResponse({"errors": {"username": ["Dieser Nutzername ist bereits vergeben."]}}, status=400)
    except ValidationError as exc:
        return JsonResponse({"errors": {"detail": exc.messages}}, status=503)
    return JsonResponse(
        {
            "detail": (
                "Dein Konto wurde gespeichert. In dieser lokalen Demo wird keine E-Mail versendet. Öffne /examplemail im selben Browser und gib den dort angezeigten Aktivierungscode auf der Anmeldeseite ein."
                if local_activation_enabled(request) else
                "Bitte bestätige deine E-Mail-Adresse über den Link in der Bestätigungs-E-Mail. Erst danach ist dein Konto aktiv."
            ),
            "email": user.email,
            "emailVerificationRequired": True,
            "emailDelivery": account_email_delivery_mode(request),
            "login_url": "/wohnungssuche/login",
            **local_registration_payload(request, user, next_url=confirmation_next),
        },
        status=201,
    )


@csrf_exempt
@never_cache
@require_POST
def housing_token_auth_api(request):
    data, error = housing_json_body(request)
    if error:
        return error
    if not isinstance(data.get("username"), str) or not isinstance(data.get("password"), str):
        return JsonResponse({"errors": {"detail": ["Nutzername und Passwort sind erforderlich."]}}, status=400)
    user = authenticate(request, username=data["username"], password=data["password"])
    if not user:
        pending_user = pending_account_for_credentials(data["username"], data["password"])
        if pending_user:
            local_payload = {}
            explanation = "Bitte bestätige zuerst deine E-Mail-Adresse über den Link in der Bestätigungs-E-Mail."
            if local_activation_enabled(request):
                issue_local_activation(request, pending_user, next_url="/wohnungssuche/dashboard")
                local_payload = {
                    "emailDelivery": "local",
                    **local_registration_payload(request, pending_user, next_url="/wohnungssuche/dashboard"),
                }
                explanation = "Dein Konto ist noch nicht aktiviert. In dieser lokalen Demo wird keine E-Mail versendet. Nutze den Aktivierungscode aus /examplemail im selben Browser."
            return JsonResponse({
                "errors": {"detail": [explanation]},
                "code": "email_verification_required",
                **local_payload,
            }, status=403)
        return JsonResponse({"errors": {"detail": ["Nutzername oder Passwort wurden nicht akzeptiert."]}}, status=400)
    if zweifaktor_ablauf.aktiver_eintrag(user) is not None:
        # Ein Token nur mit Passwort würde die Zwei-Faktor-Anmeldung umgehen. Über die Website
        # angemeldet (mit Code), bekommt die Wohnungssuche ihr Token aus der Sitzung.
        clear_login_attempts(request)
        return JsonResponse({"errors": {"detail": [ANTWORT_APP]}, "code": "two_factor_required"}, status=403)
    clear_login_attempts(request, user)
    token = make_housing_auth_token(user)
    return JsonResponse({"token": token, "user_id": user.pk, "username": user.username})


@never_cache
@require_GET
def housing_auth_config(request):
    local = local_activation_enabled(request)
    pending = pending_local_activation(request) if local else None
    response = JsonResponse({
        "emailDelivery": account_email_delivery_mode(request),
        "localActivationAvailable": local,
        "exampleMailUrl": reverse("pages:example_mail") if local else None,
        "passwordResetUrl": f"{reverse('password_reset')}?{urlencode({'next': '/wohnungssuche/login'})}",
        "verificationResendUrl": f"{reverse('pages:verification_resend')}?{urlencode({'next': '/wohnungssuche/dashboard'})}",
        "activationUrl": local_activation_login_url(request, pending[0], next_url="/wohnungssuche/dashboard") if pending else None,
    })
    response["Cache-Control"] = "private, no-store, max-age=0"
    response["X-Robots-Tag"] = "noindex, nofollow"
    response["Vary"] = "Cookie"
    return response


@never_cache
@require_GET
def housing_listings_api(request):
    user = housing_authenticated_user(request)
    if not user:
        return JsonResponse({"detail": "Authentication credentials were not provided."}, status=401)
    listings = list(HOUSING_SEARCH_SOURCE_LINKS)
    query = request.GET.get("search", "").strip().lower()
    city = request.GET.get("city", "").strip()
    max_cold_rent = request.GET.get("max_cold_rent", "").strip()
    max_warm_rent = request.GET.get("max_warm_rent", "").strip()

    if query:
        listings = [
            listing for listing in listings
            if query in " ".join(
                str(listing.get(field) or "")
                for field in ("title", "city", "description", "source_name", "status")
            ).lower()
        ]
    if city:
        listings = [listing for listing in listings if listing.get("city") == city]
    if max_cold_rent:
        try:
            max_cold = float(max_cold_rent)
            listings = [
                listing for listing in listings
                if listing.get("cold_rent") is not None and float(listing["cold_rent"]) <= max_cold
            ]
        except ValueError:
            pass
    if max_warm_rent:
        try:
            max_warm = float(max_warm_rent)
            listings = [
                listing for listing in listings
                if listing.get("warm_rent") is not None and float(listing["warm_rent"]) <= max_warm
            ]
        except ValueError:
            pass

    return JsonResponse({"count": len(listings), "next": None, "previous": None, "results": listings})


@never_cache
@require_GET
def housing_sources_api(request):
    user = housing_authenticated_user(request)
    if not user:
        return JsonResponse({"detail": "Authentication credentials were not provided."}, status=401)
    return JsonResponse({"count": 0, "next": None, "previous": None, "results": []})
