"""Login checks and the signed cookie shared by the DeutschLive views."""

import ipaddress
from functools import wraps

from django.conf import settings
from django.contrib.auth import logout
from django.core import signing
from django.http import JsonResponse
from django.utils.crypto import constant_time_compare

from .presenters import _get_profile
from .security import log_security_event


def api_login_required(view_func):
    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        if not request.user.is_authenticated or not _has_valid_auth_token(request):
            log_security_event("api_auth_required", path=request.path, user_id=getattr(request.user, "id", None))
            logout(request)
            return JsonResponse({"error": "Authentication required."}, status=401)
        if not _can_use_learning_account(request.user):
            log_security_event("email_verification_required", path=request.path, user_id=request.user.id)
            logout(request)
            return JsonResponse({"error": "Bitte bestätigen Sie zuerst Ihre E-Mail-Adresse."}, status=403)
        return view_func(request, *args, **kwargs)

    return wrapper


def premium_required(view_func):
    @api_login_required
    def wrapper(request, *args, **kwargs):
        if not _get_profile(request.user).has_premium_access:
            log_security_event("premium_route_denied", path=request.path, user_id=request.user.id)
            return JsonResponse({"error": "Premium access required."}, status=402)
        return view_func(request, *args, **kwargs)

    return wrapper


def _client_ip(request):
    try:
        from config.client_ip import client_ip
        return str(ipaddress.ip_address(client_ip(request)))
    except ValueError:
        return None


def _set_auth_token(response, user):
    token = signing.dumps({"uid": user.pk, "auth": user.get_session_auth_hash()}, salt="learning-auth")
    response.set_cookie(
        "learning_auth_token",
        token,
        max_age=settings.AUTH_TOKEN_MAX_AGE,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="Lax",
    )


def _has_valid_auth_token(request):
    token = request.COOKIES.get("learning_auth_token")
    if not token:
        return False
    try:
        payload = signing.loads(
            token,
            salt="learning-auth",
            max_age=settings.AUTH_TOKEN_MAX_AGE,
        )
    except (signing.BadSignature, ValueError, TypeError):
        return False
    return (isinstance(payload, dict) and payload.get("uid") == request.user.pk
            and isinstance(payload.get("auth"), str)
            and constant_time_compare(payload["auth"], request.user.get_session_auth_hash()))


def _can_use_learning_account(user):
    # New accounts stay inactive until the shared email confirmation succeeds.
    # Existing active accounts retain access without a second verification state.
    return user.is_active
