"""Registration, login, password, email and settings of a learning account."""

import ipaddress
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.hashers import check_password
from django.contrib.auth.models import Group, User
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import redirect
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from pages.auth_session import initialize_authenticated_session
from pages.local_activation import local_registration_payload
from pages.login_security import clear_login_attempts
from pages.verification import (
    account_email_delivery_mode,
    pending_account_for_credentials,
    send_pending_account_verification,
)

from ..access import (
    _can_use_learning_account,
    _client_ip,
    _has_valid_auth_token,
    _set_auth_token,
    api_login_required,
)
from ..input import _json_body, Field, json_input, text
from ..models import (
    BotExchange,
    ChatHistory,
    Feedback,
    QuizAttempt,
    Subscription,
    UserProfile,
    UserProgress,
    UserVocabulary,
    WritingExercise,
)
from ..presenters import (
    _get_profile,
    _serialize_profile,
    _serialize_subscription,
    _serialize_user,
    _serialize_writing_exercise,
)
from ..security import log_security_event


@ensure_csrf_cookie
@require_GET
def csrf(request):
    return JsonResponse({"csrfToken": get_token(request)})


@require_GET
def me(request):
    if not request.user.is_authenticated or not _has_valid_auth_token(request):
        response = JsonResponse({"user": None})
        if request.user.is_authenticated or request.COOKIES.get("learning_auth_token") or request.session.get("_auth_user_id"):
            logout(request)
            response.delete_cookie("learning_auth_token", samesite="Lax")
        # A regular guest account refresh must retain the issued quiz's anonymous owner.
        return response
    if not _can_use_learning_account(request.user):
        logout(request)
        return JsonResponse({"user": None})

    profile = _get_profile(request.user)
    return JsonResponse({"user": _serialize_user(request.user, profile), "authTokenExpiresAt": _token_expires_at()})


@require_POST
@json_input(username=text(150), email=text(254), password=text(1024))
def register(request):
    data = _json_body(request)
    username = User.normalize_username(data.get("username", "").strip())
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not username or not email or not password:
        return JsonResponse({"error": "Укажите имя пользователя, E-Mail и пароль."}, status=400)
    try:
        User._meta.get_field("username").clean(username, None)
        validate_email(email)
        validate_password(password, User(username=username, email=email))
    except ValidationError as error:
        return JsonResponse({"error": " ".join(error.messages)}, status=400)
    if User.objects.filter(
        Q(username__iexact=username) | Q(email__iexact=username)
        | Q(username__iexact=email) | Q(email__iexact=email),
    ).exists():
        return JsonResponse({"error": "Регистрацию нельзя завершить с этими данными."}, status=400)

    try:
        with transaction.atomic():
            user = User.objects.create_user(username=username, email=email, password=password, is_active=False)
            _ensure_groups()
            user.groups.add(Group.objects.get(name="learner"))
            _get_profile(user)
            if not send_pending_account_verification(user, next_url="/deutschlive/account?emailConfirmed=1", request=request):
                raise ValidationError("Bestätigungs-E-Mail konnte gerade nicht versendet werden. Bitte später erneut versuchen.")
    except ValidationError as error:
        return JsonResponse({"error": " ".join(error.messages)}, status=503)
    except IntegrityError:
        return JsonResponse({"error": "Регистрацию нельзя завершить с этими данными."}, status=400)

    payload = {
        "ok": True,
        "message": "Bitte bestätigen Sie Ihre E-Mail-Adresse über den Link in der E-Mail. Erst danach ist Ihr Konto aktiv.",
        "emailVerificationRequired": True,
        "emailDelivery": account_email_delivery_mode(request),
        **local_registration_payload(request, user, next_url="/deutschlive/account?emailConfirmed=1"),
    }
    response = JsonResponse(payload, status=201)
    return response


@require_POST
@json_input(username=text(150), password=text(1024))
def login_view(request):
    data = _json_body(request)
    username = data.get("username", "").strip()
    password = data.get("password", "")
    user = authenticate(request, username=username, password=password)

    if user is None:
        if pending_account_for_credentials(username, password):
            return JsonResponse({
                "error": "Bitte bestätigen Sie zuerst Ihre E-Mail-Adresse über den Link in der E-Mail.",
                "code": "email_verification_required",
            }, status=403)
        log_security_event("login_failed", username=username, ip=_client_ip(request))
        return JsonResponse({"error": "Неверное имя пользователя или пароль."}, status=400)
    if not user.is_active:
        return JsonResponse({"error": "Этот аккаунт отключён."}, status=403)
    if not _can_use_learning_account(user):
        return JsonResponse({"error": "Bitte bestätigen Sie zuerst Ihre E-Mail-Adresse."}, status=403)

    login(request, user)
    initialize_authenticated_session(request, user, reset_activity=True)
    request.session.set_expiry(settings.AUTH_TOKEN_MAX_AGE)
    clear_login_attempts(request)
    profile = _get_profile(user)
    response = JsonResponse({"user": _serialize_user(user, profile), "authTokenExpiresAt": _token_expires_at()})
    _set_auth_token(response, user)
    return response


@require_POST
def logout_view(request):
    logout(request)
    response = JsonResponse({"ok": True})
    response.delete_cookie("learning_auth_token", samesite="Lax")
    return response


@require_POST
@json_input(identifier=text(254))
def request_password_reset(request):
    if not _local_demo_recovery_enabled(request):
        return _demo_recovery_disabled()
    data = _json_body(request)
    identifier = data.get("identifier", "").strip()
    if not identifier:
        return JsonResponse({"error": "Укажите имя пользователя или E-Mail."}, status=400)

    user = User.objects.filter(email__iexact=identifier).first() or User.objects.filter(username__iexact=identifier).first()
    payload = {
        "ok": True,
        "message": "Если аккаунт найден, мы подготовим ссылку для сброса пароля.",
    }
    if user and user.is_active:
        payload["resetToken"] = _make_password_reset_token(user)
    payload["demo"] = True
    payload["message"] = "Lokale Demo: Falls das Beispielkonto existiert, wurde ein Wiederherstellungstoken vorbereitet. Es wird keine E-Mail versendet."
    return JsonResponse(payload)


@require_POST
@json_input(token=text(2048), password=text(1024))
def confirm_password_reset(request):
    if not _local_demo_recovery_enabled(request):
        return _demo_recovery_disabled()
    data = _json_body(request)
    token = data.get("token", "")
    password = data.get("password", "")
    user = _user_from_signed_token(token, "password-reset", max_age=60 * 60)
    if user is None:
        return JsonResponse({"error": "Ссылка недействительна или устарела."}, status=400)
    try:
        validate_password(password, user)
    except ValidationError as error:
        return JsonResponse({"error": " ".join(error.messages)}, status=400)
    user.set_password(password)
    user.save(update_fields=["password"])
    return JsonResponse({"ok": True, "message": "Пароль обновлён."})


@require_http_methods(["GET", "POST"])
@json_input(token=text(2048))
def confirm_email(request):
    token = request.GET.get("token", "") if request.method == "GET" else _json_body(request).get("token", "")
    user = _user_from_signed_token(token, "email-confirm", max_age=60 * 60 * 24)
    if user is None:
        if request.method == "GET":
            return redirect("/deutschlive/account?emailConfirmed=invalid")
        return JsonResponse({"error": "Ссылка подтверждения недействительна или устарела."}, status=400)
    profile = _get_profile(user)
    profile.email_verified = True
    profile.save(update_fields=["email_verified", "updated_at"])
    if request.method == "GET":
        return redirect("/deutschlive/account?emailConfirmed=1")
    return JsonResponse({"ok": True, "message": "E-Mail подтверждён."})


@require_POST
@json_input()
def resend_email_confirmation(request):
    if not _local_demo_recovery_enabled(request):
        return _demo_recovery_disabled()
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Authentication required."}, status=401)
    payload = {"ok": True, "demo": True, "message": "Lokale Demo: Es wird keine Bestätigungs-E-Mail versendet."}
    profile = _get_profile(request.user)
    if settings.DEBUG and not profile.email_verified:
        payload["emailVerificationToken"] = _make_email_confirmation_token(request.user)
    return JsonResponse(payload)


@api_login_required
@require_POST
@json_input(password=text(1024))
def delete_account(request):
    data = _json_body(request)
    password = data.get("password", "")
    if not check_password(password, request.user.password):
        return JsonResponse({"error": "Пароль указан неверно."}, status=400)

    user = request.user
    logout(request)
    user.delete()
    response = JsonResponse({"ok": True})
    response.delete_cookie("learning_auth_token", samesite="Lax")
    return response


@api_login_required
@require_POST
@json_input(currentPassword=text(1024), newPassword=text(1024))
def change_password(request):
    data = _json_body(request)
    current_password = data.get("currentPassword", "")
    new_password = data.get("newPassword", "")
    if not check_password(current_password, request.user.password):
        return JsonResponse({"error": "Текущий пароль указан неверно."}, status=400)
    try:
        validate_password(new_password, request.user)
    except ValidationError as error:
        return JsonResponse({"error": " ".join(error.messages)}, status=400)
    request.user.set_password(new_password)
    request.user.save(update_fields=["password"])
    logout(request)
    response = JsonResponse({"ok": True, "message": "Пароль изменён. Войдите снова."})
    response.delete_cookie("learning_auth_token", samesite="Lax")
    return response


@api_login_required
@require_GET
def export_user_data(request):
    profile = _get_profile(request.user)
    data = {
        "account": {
            "id": request.user.id,
            "username": request.user.username,
            "email": request.user.email,
            "dateJoined": request.user.date_joined.isoformat(),
            "firstName": request.user.first_name,
            "lastName": request.user.last_name,
        },
        "scope": "DeutschLive account and learning data",
        "profile": _serialize_profile(profile),
        "quizAttempts": [
            {
                "topicId": item.topic_id,
                "topicLabel": item.topic_label,
                "score": item.score,
                "total": item.total,
                "durationSeconds": item.duration_seconds,
                "difficulty": item.difficulty,
                "createdAt": item.created_at.isoformat(),
            }
            for item in QuizAttempt.objects.filter(user=request.user)
        ],
        "sceneProgress": [
            {
                "topicId": item.topic_id,
                "sceneId": item.scene_key,
                "status": item.status,
                "completedExercises": item.completed_exercises,
                "lastActivityAt": item.last_activity_at.isoformat(),
            }
            for item in UserProgress.objects.filter(user=request.user)
        ],
        "vocabulary": [
            {
                "wordDe": item.word_de,
                "translationRu": item.translation_ru,
                "sourceTopicId": item.source_topic_id,
                "notes": item.notes,
                "createdAt": item.created_at.isoformat(),
            }
            for item in UserVocabulary.objects.filter(user=request.user)
        ],
        "writingHistory": [
            _serialize_writing_exercise(item) for item in WritingExercise.objects.filter(user=request.user)
        ],
        "botExchanges": list(BotExchange.objects.filter(user=request.user).values("id", "question", "answer", "created_at")),
        "chatHistory": list(ChatHistory.objects.filter(user=request.user).values(
            "id", "mode", "user_message", "bot_response", "correction", "created_at",
        )),
        "feedback": list(Feedback.objects.filter(user=request.user).values(
            "id", "category", "message", "status", "page_path", "contact_email",
            "user_agent", "ip_address", "created_at", "updated_at",
        )),
        "subscriptions": [
            {**_serialize_subscription(item),
             "currentPeriodStart": item.current_period_start, "createdAt": item.created_at, "updatedAt": item.updated_at}
            for item in Subscription.objects.filter(user=request.user).select_related("plan")
        ],
        "achievements": list(request.user.achievements.values("code", "title")),
    }
    response = JsonResponse({"export": data, "format": "json"}, json_dumps_params={"ensure_ascii": False, "indent": 2})
    response["Content-Disposition"] = 'attachment; filename="deutsch-live-export.json"'
    return response


@api_login_required
@require_http_methods(["PATCH"])
@json_input(
    level=text(16, choices=(value for value, _label in UserProfile.LEVEL_CHOICES)),
    mainGoal=text(160), preferredTopic=text(64), saveProgress=Field(kind=bool),
    interfaceLanguage=text(8, choices=(value for value, _label in UserProfile.INTERFACE_LANGUAGE_CHOICES)),
    explanationLanguage=text(8, choices=(value for value, _label in UserProfile.LANGUAGE_CHOICES)),
)
def update_settings(request):
    data = _json_body(request)
    profile = _get_profile(request.user)
    field_map = {
        "level": "level",
        "mainGoal": "main_goal",
        "preferredTopic": "preferred_topic",
        "saveProgress": "save_progress",
        "interfaceLanguage": "interface_language",
        "explanationLanguage": "explanation_language",
    }
    for api_field, model_field in field_map.items():
        if api_field in data:
            setattr(profile, model_field, data[api_field])
    profile.save()
    return JsonResponse({"settings": _serialize_profile(profile)})


def _make_email_confirmation_token(user):
    return signing.TimestampSigner(salt="email-confirm").sign(str(user.id))


def _make_password_reset_token(user):
    return signing.dumps({"uid": user.pk, "token": default_token_generator.make_token(user)}, salt="password-reset")


def _user_from_signed_token(token, salt, max_age):
    if not token:
        return None
    try:
        if salt == "password-reset":
            payload = signing.loads(token, salt=salt, max_age=max_age)
            if not isinstance(payload, dict) or type(payload.get("uid")) is not int:
                return None
            user = User.objects.filter(pk=payload["uid"], is_active=True).first()
            return user if user and default_token_generator.check_token(user, payload.get("token", "")) else None
        user_id = signing.TimestampSigner(salt=salt).unsign(token, max_age=max_age)
    except (signing.BadSignature, ValueError, TypeError, OverflowError):
        return None
    try:
        return User.objects.filter(id=user_id, is_active=True).first()
    except (ValueError, TypeError, OverflowError):
        return None


def _local_demo_recovery_enabled(request):
    if not settings.DEBUG:
        return False
    try:
        return ipaddress.ip_address(request.META.get("REMOTE_ADDR", "")).is_loopback
    except ValueError:
        return False


def _demo_recovery_disabled():
    return JsonResponse({
        "error": "Portfolio-Demo: Passwort- und E-Mail-Wiederherstellung ist nur lokal im Entwicklungsmodus verfügbar. Es werden keine E-Mails versendet.",
        "code": "demo_recovery_disabled", "demo": True,
    }, status=501)


def _token_expires_at():
    return (timezone.now() + timedelta(seconds=settings.AUTH_TOKEN_MAX_AGE)).isoformat()


def _ensure_groups():
    for group_name in ["learner", "mentor", "content_manager"]:
        Group.objects.get_or_create(name=group_name)
