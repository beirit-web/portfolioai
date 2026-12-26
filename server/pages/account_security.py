"""Shared database-backed budgets for account creation and recovery."""

from datetime import timedelta
import json

from config.client_ip import client_ip

from django.contrib.auth import get_user_model
from django.db.models import F
from django.http import JsonResponse
from django.utils.crypto import salted_hmac
from django.utils import timezone

from .models import LoginAttemptBucket

WINDOW_SECONDS = 15 * 60


def consume_budget(scope, value, limit):
    # HMAC mit dem SECRET_KEY: Aus dem Schlüssel lässt sich keine IP-Adresse zurückrechnen.
    key = salted_hmac("pages.account_security", f"{scope}:{value}", algorithm="sha256").hexdigest()
    now = timezone.now()
    LoginAttemptBucket.objects.filter(expires_at__lte=now).delete()
    LoginAttemptBucket.objects.get_or_create(
        key=key, defaults={"expires_at": now + timedelta(seconds=WINDOW_SECONDS)},
    )
    return bool(LoginAttemptBucket.objects.filter(key=key, attempts__lt=limit).update(attempts=F("attempts") + 1))


# Views are recognised by module and name. A renamed or moved view must be changed
# here too; test_account_safety checks that every entry still exists.
REGISTER_VIEWS = {
    ("pages.session_views", "register"),
    ("pages.housing_views", "housing_register_api"),
    ("lessons.views.account", "register"),
}
RECOVERY_VIEWS = {
    ("pages.account_views", "AccountPasswordResetView"),
    ("pages.verification", "AccountVerificationResendView"),
}
EMAIL_CHANGE_VIEWS = {
    ("pages.email_change", "confirm_email_change"),
}
SENSITIVE_VIEWS = {
    ("pages.session_views", "profile_page"),
    ("pages.session_views", "delete_account"),
    ("lessons.views.account", "delete_account"),
    ("lessons.views.account", "change_password"),
    ("django.contrib.auth.views", "PasswordChangeView"),
    ("django.contrib.admin.sites", "password_change"),
}


class AccountSubmissionLimitMiddleware:
    """Apply budgets after CSRF validation, including every alias of a view."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        return self.get_response(request)

    def process_view(self, request, view_func, view_args, view_kwargs):
        if request.method != "POST":
            return None
        view_class = getattr(view_func, "view_class", None)
        view = (view_func.__module__, view_class.__name__ if view_class else view_func.__name__)
        if view in REGISTER_VIEWS:
            scope = "register"
        elif view in RECOVERY_VIEWS:
            scope = "recovery"
        elif view in EMAIL_CHANGE_VIEWS:
            scope = "email_change"
        elif view in SENSITIVE_VIEWS:
            if not request.user.is_authenticated:
                return None
            scope = "sensitive"
        else:
            return None
        if request.content_type == "application/json":
            try:
                data = json.loads(request.body)
            except (ValueError, UnicodeDecodeError, RecursionError):
                data = {}
            if not isinstance(data, dict):
                data = {}
        else:
            data = request.POST
        identifier = data.get("email", "")
        identifier = get_user_model().normalize_username(identifier.strip()).casefold() if isinstance(identifier, str) else ""
        if scope == "sensitive":
            identifier = str(request.user.pk)
        elif scope == "email_change":
            identifier = str(view_kwargs.get("user_id", ""))
        # Only configured proxy headers are trusted. A second budget prevents bypass by
        # rotating addresses, while the first applies equally to unknown users.
        peer = client_ip(request)
        allowed = consume_budget(scope + ":peer", peer, 50)
        if allowed:
            allowed = consume_budget(scope + ":identity", f"{peer}|{identifier}", 5)
        if allowed:
            return None
        from config.error_views import error_response, wants_json_error_response

        response = JsonResponse({"error": "Zu viele Anfragen. Bitte versuchen Sie es später erneut.", "code": "account_rate_limited"}, status=429) if wants_json_error_response(request) else error_response(request, 429)
        response["Retry-After"] = str(WINDOW_SECONDS)
        response["Cache-Control"] = "no-store"
        return response
