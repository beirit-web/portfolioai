"""Registration, sign-in, session status, profile and account deletion."""

import logging
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from django.contrib import messages
from django.contrib.auth import login, logout
from django.contrib.auth.decorators import login_required
from django.contrib.auth.models import User
from django.core.cache import cache
from django.db import transaction
from django.forms import ValidationError
from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.urls import reverse
from django.utils.encoding import force_str
from django.utils.http import url_has_allowed_host_and_scheme, urlsafe_base64_decode
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.debug import sensitive_post_parameters
from django.views.decorators.http import require_GET, require_POST, require_http_methods

from lessons.models import UserProfile as LearningUserProfile
from pages.modules.tokens import email_verification_token_generator

from .account_i18n import account_text_lazy as account_copy
from .auth_session import (
    SESSION_GENERATION_SESSION_KEY,
    SESSION_IDLE_TIMEOUT_REASON,
    SESSION_REVOKED_REASON,
    AccountRemovedError,
    check_authenticated_session,
    get_remaining_session_seconds,
    get_session_idle_timeout_seconds,
    initialize_authenticated_session,
    touch_user_activity,
)
from .forms import DeleteAccountForm, LoginForm, RegistrationForm, UserAccountForm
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
from .models import Profile
from .seo import login_page_metadata
from .seo_views import build_absolute_site_url
from .verification import pending_account_for_credentials, send_pending_account_verification
from .view_context import build_base_context, maybe_add_idle_timeout_message

logger = logging.getLogger(__name__)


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
        from lessons.access import _set_auth_token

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
        from lessons.access import _set_auth_token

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
            # Activation only succeeds for the pending account read above.
            if activated and pending is not None:
                activated_user, challenge = pending
                clear_login_attempts(request)
                messages.success(request, explanation)
                return redirect(local_activation_login_url(request, activated_user, next_url=next_url or challenge["next_url"]))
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
    # Pylance's bundled Django stubs predate the samesite argument (Django 3.1+).
    response.delete_cookie("learning_auth_token", samesite="Lax")  # pyright: ignore[reportCallIssue]
    return response


def _signed_out_response(request, reason: str) -> JsonResponse:
    logout(request)
    return JsonResponse(
        build_session_response_payload(request, authenticated=False, reason=reason),
        status=401,
    )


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
        return _signed_out_response(request, session_state.reason)

    try:
        profile = initialize_authenticated_session(request, request.user)
    except AccountRemovedError:
        return _signed_out_response(request, SESSION_REVOKED_REASON)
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
        return _signed_out_response(request, session_state.reason)

    try:
        profile = touch_user_activity(request.user)
    except AccountRemovedError:
        return _signed_out_response(request, SESSION_REVOKED_REASON)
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
        # Pylance's bundled Django stubs predate the samesite argument (Django 3.1+).
        response.delete_cookie("learning_auth_token", samesite="Lax")  # pyright: ignore[reportCallIssue]
        return response
    context = build_base_context(request)
    context["form"] = form
    return render(request, "pages/delete_account.html", context)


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
