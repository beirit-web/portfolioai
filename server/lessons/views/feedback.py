"""Feedback form and the security summary for staff."""

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.http import JsonResponse
from django.utils.html import strip_tags
from django.views.decorators.http import require_GET, require_POST

from ..access import _client_ip
from ..input import _json_body, json_input, text
from ..models import Feedback
from ..presenters import _serialize_feedback
from ..security import rate_limit, staff_required


@require_POST
@json_input(category=text(24), message=text(8000), contactEmail=text(254), pagePath=text(2000))
def submit_feedback(request):
    data = _json_body(request)
    category = data.get("category", "suggestion").strip()
    message = _clean_feedback_text(data.get("message", ""))
    contact_email = data.get("contactEmail", "").strip().lower()
    page_path = strip_tags(data.get("pagePath", "").strip())[:220]

    if category not in dict(Feedback.CATEGORY_CHOICES):
        return JsonResponse({"error": "Некорректная категория обратной связи."}, status=400)
    if len(message) < 10:
        return JsonResponse({"error": "Сообщение слишком короткое."}, status=400)
    if len(message) > 2000:
        return JsonResponse({"error": "Сообщение слишком длинное."}, status=400)
    if contact_email:
        try:
            validate_email(contact_email)
        except ValidationError:
            return JsonResponse({"error": "Укажите корректный E-Mail или оставьте поле пустым."}, status=400)

    rate_key = _feedback_rate_key(request)
    if not rate_limit(rate_key, limit=3, timeout_seconds=10 * 60):
        return JsonResponse({"error": "Слишком много сообщений. Попробуйте позже."}, status=429)

    feedback = Feedback.objects.create(
        user=request.user if request.user.is_authenticated else None,
        category=category,
        message=message,
        contact_email=contact_email,
        page_path=page_path,
        user_agent=request.META.get("HTTP_USER_AGENT", "")[:260],
        ip_address=_client_ip(request),
    )
    return JsonResponse({"feedback": _serialize_feedback(feedback)}, status=201)


@staff_required
@require_GET
def security_admin_summary(request):
    return JsonResponse({
        "security": {
            "csrfMiddleware": "django.middleware.csrf.CsrfViewMiddleware" in settings.MIDDLEWARE,
            "xFrameOptions": settings.X_FRAME_OPTIONS,
            "contentTypeNosniff": settings.SECURE_CONTENT_TYPE_NOSNIFF,
            "uploadMaxSizeMb": settings.SECURE_UPLOAD_MAX_SIZE_MB,
            "uploadAllowedContentTypes": settings.SECURE_UPLOAD_ALLOWED_CONTENT_TYPES,
        }
    })


def _clean_feedback_text(value):
    return " ".join(strip_tags(value).split())


def _feedback_rate_key(request):
    user_part = f"user:{request.user.id}" if request.user.is_authenticated else f"ip:{_client_ip(request)}"
    return f"feedback:{user_part}"
