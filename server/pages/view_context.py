"""Page context and request helpers shared by the view modules."""

import hashlib
import logging

from django.conf import settings
from django.contrib import messages
from django.templatetags.static import static
from django.utils.translation import override

from config.client_ip import client_ip

from .account_i18n import account_text_lazy as account_copy
from .auth_session import get_session_idle_timeout_seconds

logger = logging.getLogger(__name__)


def safe_static_url(path: str, fallback_path: str | None = None) -> str:
    try:
        return static(path)
    except ValueError:
        fallback = fallback_path or path
        logger.warning("Static manifest entry missing for %s; using %s", path, fallback)
        return f"{settings.STATIC_URL.rstrip('/')}/{fallback.lstrip('/')}"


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
    Uses the client address from a trusted proxy only (client_ip), user agent and session key.
    """
    try:
        addr = client_ip(request)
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
