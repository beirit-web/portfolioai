import json
import logging
import re
from collections import defaultdict
from datetime import date, datetime, time, timedelta
from urllib.parse import quote, urlsplit

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.http import JsonResponse
from django.template.loader import render_to_string
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .begrenzung import adressgruppe, schluessel, zaehlen
from .brand_mail import LANGUAGE_BRAND, NOTICE_TEMPLATE, deliver, language_logo, notice_context
from .models import CalendarAppointment, CalendarClosedDay, CalendarRequest
from .public import month_dates
from .visitor_mail import confirm_visitor

logger = logging.getLogger(__name__)
WEEKDAYS = ("Mo", "Di", "Mi", "Do", "Fr", "Sa", "So")
OPENING, CLOSING = time(9), time(17)
BUFFER = SHORTEST = timedelta(hours=1)
BOOKING_HORIZON = timedelta(days=183)
MAX_BODY = 8 * 1024
RATE_LIMIT, RATE_WINDOW = 5, timedelta(hours=1)
FORMATS = {value for value, _ in CalendarRequest._meta.get_field("format").choices}
PHONE = re.compile(r"[0-9+()/ .-]{5,40}")


def free_windows(day, occupied):
    """Free times of a day as (start, end) pairs, from its occupied (start, end) times.

    An hour stays free before and after every entry. A gap before an entry counts
    when a one-hour appointment fits; the end is None when the day stays free until closing.
    """
    if day.weekday() >= 5:
        return []
    start, closing = datetime.combine(day, OPENING), datetime.combine(day, CLOSING)
    windows = []
    for begin, end in sorted(occupied):
        until = (datetime.combine(day, begin) - BUFFER).replace(second=0, microsecond=0)
        if until >= closing:
            break
        if until - start >= SHORTEST:
            windows.append((start.time(), until.time()))
        after = datetime.combine(day, end) + BUFFER
        if after.second or after.microsecond:
            after = (after + timedelta(minutes=1)).replace(second=0, microsecond=0)
        start = max(start, after)
    if start < closing:
        windows.append((start.time(), None))
    return windows


def can_start(windows, wish):
    """Whether an appointment may begin at this time: an hour must fit before the next entry."""
    for start, end in windows:
        latest = (datetime.combine(date.min, end) - SHORTEST).time() if end else None
        if start <= wish and (wish <= latest if latest else wish < CLOSING):
            return True
    return False


def blocked_days(first, last):
    """Whole days closed in the administration. Only the date is read, not the note."""
    return set(CalendarClosedDay.objects.filter(date__range=(first, last)).values_list("date", flat=True))


def free_times(first, last):
    """Free windows per day from first to last; an empty list for a closed day."""
    occupied, blocked = defaultdict(list), blocked_days(first, last)
    for day, start, end in CalendarAppointment.objects.filter(
            date__range=(first, last)).values_list("date", "start_time", "end_time"):
        occupied[day].append((start, end))
    days, day = {}, first
    while day <= last:
        days[day] = [] if day in blocked else free_windows(day, occupied[day])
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
    days = {day.isoformat(): [[f"{start:%H:%M}", f"{end:%H:%M}" if end else None] for start, end in free[day]]
            for day in dates}
    return JsonResponse({"month": month, "days": days})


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
        if not now.date() <= day <= now.date() + BOOKING_HORIZON or not free:
            errors["date"] = "unavailable"
        elif not can_start(free, wish) or (day == now.date() and wish <= now.time()):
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


def notice_html(entry, day, reply_url, logo_src):
    """Die gestaltete Benachrichtigung; der Antwort-Knopf öffnet die vorbereitete Antwort in der Administration."""
    return render_to_string(NOTICE_TEMPLATE, notice_context(
        LANGUAGE_BRAND,
        titel="Neue Terminanfrage",
        vorschau=f"{entry.name} wünscht einen Termin am {day}, ab {entry.time:%H:%M} Uhr.",
        quelle="TERMINKALENDER",
        ueberschrift="Eine neue Terminanfrage für dich.",
        name=entry.name, email=entry.email,
        mail_link=f"mailto:{quote(entry.email, safe='@')}?subject={quote(f'Terminanfrage {entry.date:%d.%m.%Y}')}",
        haupt=("WUNSCHTERMIN", f"{day}, ab {entry.time:%H:%M} Uhr"),
        zeilen=[("Gesprächsform", entry.get_format_display()), ("Telefon", entry.phone or "–"),
                ("Sprache der Seite", {"de": "Deutsch", "ru": "Russisch"}.get(entry.language, entry.language))],
        nachricht=entry.message,
        knopf="Anfrage beantworten", knopf_link=reply_url,
        hinweis="Der Knopf öffnet die Antwort mit Vorschau im Admin. Du kannst auch direkt in deinem Mailprogramm "
                "auf „Antworten“ klicken.",
        fusszeile="Diese Benachrichtigung wurde über deinen Terminkalender erstellt.",
        logo_quelle=logo_src,
    ))


def notify_owner(entry, reply_url):
    recipient = getattr(settings, "CONTACT_EMAIL", "")
    if not (recipient and getattr(settings, "EMAIL_HOST", "")):
        return
    day = f"{WEEKDAYS[entry.date.weekday()]}, {entry.date:%d.%m.%Y}"
    text = (
        f"Neue Terminanfrage über den Kalender\n\n"
        f"Wunschtag: {day}, ab {entry.time:%H:%M} Uhr\n"
        f"Gesprächsform: {entry.get_format_display()}\n"
        f"Name: {entry.name}\nE-Mail: {entry.email}\nTelefon: {entry.phone or '–'}\n"
        f"Sprache der Seite: {entry.language}\n\n{entry.message}\n\n"
        f"Im Admin beantworten: {reply_url}\n"
    )
    html, images = None, ()
    try:
        logo = language_logo()
        html = notice_html(entry, day, reply_url, "cid:service-logo" if logo else "")
        images = [("service-logo", logo, "png")] if logo else ()
    except Exception as exc:  # Without its design the notice still goes out as text.
        logger.warning("Calendar mail styling failed (%s); using text", type(exc).__name__)
    try:
        deliver(f"Terminanfrage {entry.date:%d.%m.%Y}: {entry.name}", text, recipient,
                reply_to=[entry.email], html=html, images=images)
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
    # Gezählt in der Datenbank, damit die Grenze für alle Server-Prozesse gemeinsam gilt.
    if not zaehlen(schluessel("terminanfrage", adressgruppe(request)), RATE_WINDOW, RATE_LIMIT):
        return JsonResponse({"error": "rate_limited"}, status=429)
    if data.get("website"):
        # Filled only by bots; answer like a success so they learn nothing.
        return JsonResponse({"ok": True}, status=201)
    values, errors = clean_request(data, timezone.localtime())
    if errors:
        return JsonResponse({"errors": errors}, status=400)
    confirmed = False
    recent = timezone.now() - timedelta(minutes=10)
    if not CalendarRequest.objects.filter(email__iexact=values["email"], date=values["date"], created_at__gte=recent).exists():
        entry = CalendarRequest.objects.create(**values, privacy_consent_at=timezone.now())
        notify_owner(entry, request.build_absolute_uri(
            reverse("admin:service_calendar_calendarrequest_reply", args=[entry.pk])))
        confirmed = confirm_visitor(entry)
    # The page only announces a confirmation that was really sent.
    return JsonResponse({"ok": True, "confirmed": confirmed}, status=201)
