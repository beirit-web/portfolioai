"""Contact form submission with rate and duplicate limits."""

import hashlib
import logging

from django.conf import settings
from django.core.cache import cache
from django.http import Http404, JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_GET, require_POST

from pages.modules.mail import send_contact_notification_email
from config.client_ip import client_ip

from .forms import ContactRequestForm
from .models import ChatMessage, Profile
from .view_context import get_client_fingerprint, get_preferred_language

logger = logging.getLogger(__name__)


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
    # Only the address counts: session, cookies, user agent and forwarded headers
    # are chosen by the sender and must not open a new budget.
    digest = hashlib.sha256(client_ip(request).encode("utf-8", errors="ignore")).hexdigest()
    return f"contact-rate:{digest}"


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
            "Contact form rate limit exceeded client=%s ua=%s",
            key.removeprefix("contact-rate:")[:16],
            (request.META.get("HTTP_USER_AGENT") or "")[:120],
        )
        return True
    cache.set(key, attempts + 1, timeout=timeout)
    return False


def contact_duplicate_submission(contact_form: ContactRequestForm) -> bool:
    key = _contact_duplicate_key(contact_form)
    timeout = int(getattr(settings, "CONTACT_DUPLICATE_WINDOW_SECONDS", 120))
    return not cache.add(key, "1", timeout=timeout)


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


@require_GET
def contact_action_redirect(request, action):
    # Contact is offered through the form; runtime settings must not expose
    # private recipients or telephone numbers through legacy redirect URLs.
    raise Http404("Contact action unavailable")
