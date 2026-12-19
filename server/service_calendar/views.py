import hashlib
import json
import logging
import re
from datetime import date, datetime, time, timedelta
from urllib.parse import urlsplit

from django.apps import apps
from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.mail import EmailMessage
from django.core.validators import validate_email
from django.db.models import Max
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .models import CalendarAppointment, CalendarRequest
from .public import month_dates

logger = logging.getLogger(__name__)
OPENING, CLOSING = time(9), time(17)
BOOKING_HORIZON = timedelta(days=183)
MAX_BODY = 8 * 1024
RATE_LIMIT, RATE_WINDOW = 5, 60 * 60
FORMATS = {value for value, _ in CalendarRequest._meta.get_field("format").choices}
PHONE = re.compile(r"[0-9+()/ .-]{5,40}")


def first_free(day, latest_end):
    """Earliest public time of a day, or None when the day is closed."""
    start = datetime.combine(day, OPENING)
    if latest_end is not None:
        start = max(start, datetime.combine(day, latest_end) + timedelta(hours=1))
    if start.second or start.microsecond:
        start = (start + timedelta(minutes=1)).replace(second=0, microsecond=0)
    return start.time() if day.weekday() < 5 and start < datetime.combine(day, CLOSING) else None


def latest_ends(first, last):
    return dict(CalendarAppointment.objects.filter(date__range=(first, last))
                .values("date").annotate(latest=Max("end_time")).values_list("date", "latest"))


def blocked_days(first, last):
    """Whole days entered under "Nicht verfügbare Tage" in the service admin.

    Only the date is read: no note and no person. Without that older list,
    as in the isolated tests, no day is blocked."""
    try:
        unavailable = apps.get_model("pages", "UnavailableDay")
    except LookupError:
        return set()
    return set(unavailable.objects.filter(date__range=(first, last)).values_list("date", flat=True))


def free_times(first, last):
    """First free time per day from first to last; None for a closed day."""
    latest, blocked = latest_ends(first, last), blocked_days(first, last)
    days, day = {}, first
    while day <= last:
        days[day] = None if day in blocked else first_free(day, latest.get(day))
        day += timedelta(days=1)
    return days


@require_GET
@never_cache
def availability(request):
    month = request.GET.get("month", "")
    try:
        dates = month_dates(month)
    except ValueError:
        return JsonResponse({"error": "invalid_month"}, status=400)
    free = free_times(dates[0], dates[-1])
    days = {}
    for day in dates:
        days[day.isoformat()] = free[day].strftime("%H:%M") if free[day] else None
    return JsonResponse({"month": month, "days": days})


def _client_key(request):
    address = request.META.get("HTTP_FLY_CLIENT_IP") or request.META.get("REMOTE_ADDR") or "unknown"
    return "calendar-request:" + hashlib.sha256(address.encode()).hexdigest()[:32]


def _same_origin(request):
    origin = request.META.get("HTTP_ORIGIN", "")
    return bool(origin) and urlsplit(origin).netloc == request.get_host()


def _text(data, key, limit):
    value = data.get(key, "")
    return value.strip()[:limit + 1] if isinstance(value, str) else ""


def clean_request(data, now):
    """Return (values, errors); errors map a field to a short code the page translates."""
    errors, values = {}, {}
    try:
        day = date.fromisoformat(data.get("date", ""))
        wish = time.fromisoformat(data.get("time", ""))
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", data["date"]) or not re.fullmatch(r"\d{2}:\d{2}", data["time"]):
            raise ValueError
    except (TypeError, ValueError, KeyError):
        errors["date"] = "invalid"
    else:
        free = free_times(day, day)[day]
        if not now.date() <= day <= now.date() + BOOKING_HORIZON or free is None:
            errors["date"] = "unavailable"
        elif wish < free or wish >= CLOSING or (day == now.date() and wish <= now.time()):
            errors["time"] = "unavailable"
        values.update(date=day, time=wish)
    name = _text(data, "name", 120)
    if not 2 <= len(name) <= 120:
        errors["name"] = "required"
    email = _text(data, "email", 254)
    try:
        validate_email(email)
    except ValidationError:
        errors["email"] = "invalid"
    phone = _text(data, "phone", 40)
    if phone and not PHONE.fullmatch(phone):
        errors["phone"] = "invalid"
    meeting = data.get("format")
    if meeting not in FORMATS:
        errors["format"] = "required"
    message = _text(data, "message", 2000)
    if not 10 <= len(message) <= 2000:
        errors["message"] = "length"
    if data.get("privacy") is not True:
        errors["privacy"] = "required"
    language = data.get("language") if data.get("language") in {"de", "ru"} else "de"
    values.update(name=name, email=email, phone=phone, format=meeting, message=message, language=language)
    return values, errors


def notify_owner(entry):
    recipient = getattr(settings, "CONTACT_EMAIL", "")
    if not (recipient and getattr(settings, "EMAIL_HOST", "")):
        return
    body = (
        f"Neue Terminanfrage über den Kalender\n\n"
        f"Wunschtag: {entry.date:%d.%m.%Y}, ab {entry.time:%H:%M} Uhr\n"
        f"Gesprächsform: {entry.get_format_display()}\n"
        f"Name: {entry.name}\nE-Mail: {entry.email}\nTelefon: {entry.phone or '–'}\n"
        f"Sprache der Seite: {entry.language}\n\n{entry.message}\n"
    )
    try:
        EmailMessage(f"Terminanfrage {entry.date:%d.%m.%Y}: {entry.name}", body,
                     getattr(settings, "DEFAULT_FROM_EMAIL", None), [recipient], reply_to=[entry.email]).send()
    except Exception as exc:  # The saved request must not be lost because of mail.
        logger.warning("Calendar request mail failed (%s)", type(exc).__name__)


@csrf_exempt  # Cookie-free JSON from the same origin; checked below instead of a token.
@require_POST
@never_cache
def submit_request(request):
    if not _same_origin(request):
        return JsonResponse({"error": "origin"}, status=403)
    if request.content_type != "application/json" or len(request.body) > MAX_BODY:
        return JsonResponse({"error": "format"}, status=400)
    try:
        data = json.loads(request.body)
    except (UnicodeDecodeError, ValueError):
        return JsonResponse({"error": "format"}, status=400)
    if not isinstance(data, dict):
        return JsonResponse({"error": "format"}, status=400)
    key = _client_key(request)
    attempts = cache.get(key, 0)
    if attempts >= RATE_LIMIT:
        return JsonResponse({"error": "rate_limited"}, status=429)
    cache.set(key, attempts + 1, RATE_WINDOW)
    if data.get("website"):
        # Filled only by bots; answer like a success so they learn nothing.
        return JsonResponse({"ok": True}, status=201)
    values, errors = clean_request(data, timezone.localtime())
    if errors:
        return JsonResponse({"errors": errors}, status=400)
    recent = timezone.now() - timedelta(minutes=10)
    if not CalendarRequest.objects.filter(email__iexact=values["email"], date=values["date"], created_at__gte=recent).exists():
        entry = CalendarRequest.objects.create(**values, privacy_consent_at=timezone.now())
        notify_owner(entry)
    return JsonResponse({"ok": True}, status=201)
