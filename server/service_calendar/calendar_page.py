"""Phone-friendly calendar page in the administration: see, add and remove occupied times.

The public calendar only shows "free from" per day. This page shows the entries
themselves and, next to them, what visitors see for that day.
"""

import calendar
from datetime import date, datetime, time, timedelta

from django.apps import apps
from django.contrib import messages
from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction
from django.http import HttpResponseRedirect
from django.template.response import TemplateResponse
from django.urls import NoReverseMatch, reverse
from django.utils import timezone
from django.utils.http import urlencode

from .models import CalendarAppointment
from .views import BOOKING_HORIZON, blocked_days, first_free

WEEKDAYS = ("Mo", "Di", "Mi", "Do", "Fr", "Sa", "So")
WEEKDAY_NAMES = ("Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag")
MONTHS = ("Januar", "Februar", "März", "April", "Mai", "Juni", "Juli",
          "August", "September", "Oktober", "November", "Dezember")
BLOCK_NOTE = "Im Kalender gesperrt"
DETAIL_FIELDS = {"name": 120, "topic": 200, "address": 250}


def day_label(value):
    return f"{WEEKDAYS[value.weekday()]}, {value:%d.%m.%Y}"


def unavailable_model():
    """Whole closed days live in the service image's own list; absent in isolated tests."""
    try:
        return apps.get_model("pages", "UnavailableDay")
    except LookupError:
        return None


def parse_month(value, today):
    try:
        year, month = (int(part) for part in value.split("-"))
        return date(year, month, 1)
    except (AttributeError, ValueError):
        return today.replace(day=1)


def parse_day(value):
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        return None


def parse_time(value):
    try:
        return time.fromisoformat(value) if value else None
    except ValueError:
        return None


def shift_month(first, months):
    index = first.year * 12 + first.month - 1 + months
    return date(index // 12, index % 12 + 1, 1)


def public_status(day, appointments, blocked, today):
    """What the public calendar shows for this day, in words."""
    if day < today:
        return "Vergangen – öffentlich nicht mehr wählbar", "past"
    if day.weekday() >= 5:
        return "Wochenende – öffentlich geschlossen", "closed"
    if blocked:
        return "Ganzer Tag gesperrt – öffentlich geschlossen", "closed"
    if day > today + BOOKING_HORIZON:
        return "Noch nicht freigegeben – liegt mehr als ein halbes Jahr voraus", "closed"
    latest = max((entry.end_time for entry in appointments), default=None)
    free = first_free(day, latest)
    if free is None:
        return "Voll belegt – öffentlich keine Anfrage mehr möglich", "full"
    return f"Öffentlich: frei ab {free:%H:%M} Uhr", "open"


def suggested_times(day, appointments):
    """Default times for the form: the public free time of the day, for one hour."""
    latest = max((entry.end_time for entry in appointments), default=None)
    start = first_free(day, latest) or time(9)
    end = (datetime.combine(day, start) + timedelta(hours=1)).time()
    return start, end if end > start else time(23, 59)


def page_url(base, month, day=None, **extra):
    query = {"monat": f"{month:%Y-%m}"}
    if day:
        query["tag"] = day.isoformat()
    query.update(extra)
    return f"{base}?{urlencode(query)}" + ("#tag" if day else "")


def error_text(error):
    if hasattr(error, "message_dict"):
        return " ".join(message for messages_ in error.message_dict.values() for message in messages_)
    return " ".join(error.messages)


def handle_post(model_admin, request, base, today):
    action = request.POST.get("action", "")
    day = parse_day(request.POST.get("date"))
    if day is None:
        messages.error(request, "Bitte einen gültigen Tag wählen.")
        return HttpResponseRedirect(base)
    month = day.replace(day=1)
    back = page_url(base, month, day)
    closed = unavailable_model()

    if action == "add":
        if not model_admin.has_add_permission(request):
            raise PermissionDenied
        start, end = parse_time(request.POST.get("start_time")), parse_time(request.POST.get("end_time"))
        if start is None or end is None:
            messages.error(request, "Bitte Beginn und Ende als Uhrzeit angeben.")
            return HttpResponseRedirect(back)
        details = {key: " ".join(request.POST.get(key, "").split())[:limit] for key, limit in DETAIL_FIELDS.items()}
        entry = CalendarAppointment(date=day, start_time=start, end_time=end, **details)
        try:
            entry.full_clean()
        except ValidationError as error:
            messages.error(request, f"Nicht gespeichert: {error_text(error)}")
            return HttpResponseRedirect(back)
        entry.save()
        model_admin.log_addition(request, entry, [{"added": {}}])
        status, _ = public_status(day, CalendarAppointment.objects.filter(date=day),
                                  day in blocked_days(day, day), today)
        who = f" – {entry.name}" if entry.name else ""
        messages.success(request, f"Gespeichert: {day_label(day)}, {start:%H:%M}–{end:%H:%M} Uhr{who}. {status}.")
        return HttpResponseRedirect(back)

    if action == "delete":
        if not model_admin.has_delete_permission(request):
            raise PermissionDenied
        entry = CalendarAppointment.objects.filter(pk=request.POST.get("appointment"), date=day).first()
        if entry is None:
            messages.error(request, "Diese Belegung gibt es nicht mehr.")
            return HttpResponseRedirect(back)
        if entry.source == CalendarAppointment.SOURCE_DESKTOP:
            messages.error(request, "Dieser Termin kommt aus dem Desktop-Kalender. Bitte dort löschen oder das Häkchen „Im Web-Kalender eintragen“ entfernen.")
            return HttpResponseRedirect(back)
        label = f"{entry.start_time:%H:%M}–{entry.end_time:%H:%M} Uhr"
        model_admin.log_deletion(request, entry, str(entry))
        entry.delete()
        status, _ = public_status(day, CalendarAppointment.objects.filter(date=day),
                                  day in blocked_days(day, day), today)
        messages.success(request, f"Gelöscht: {day_label(day)}, {label}. {status}.")
        return HttpResponseRedirect(back)

    if action in {"block", "unblock"} and closed is not None:
        label = closed._meta.app_label
        if action == "block":
            if not request.user.has_perm(f"{label}.add_unavailableday"):
                raise PermissionDenied
            if not closed.objects.filter(date=day).exists():
                closed.objects.create(date=day, note=BLOCK_NOTE)
            messages.success(request, f"{day_label(day)} ist jetzt ganz gesperrt. Öffentlich geschlossen.")
        else:
            if not request.user.has_perm(f"{label}.delete_unavailableday"):
                raise PermissionDenied
            with transaction.atomic():
                closed.objects.filter(date=day).delete()
            status, _ = public_status(day, CalendarAppointment.objects.filter(date=day), False, today)
            messages.success(request, f"Sperre aufgehoben: {day_label(day)}. {status}.")
        return HttpResponseRedirect(back)

    messages.error(request, "Diese Aktion ist nicht möglich.")
    return HttpResponseRedirect(back)


def calendar_view(model_admin, request):
    if not model_admin.has_view_permission(request):
        raise PermissionDenied
    today = timezone.localdate()
    base = reverse(f"{model_admin.admin_site.name}:service_calendar_calendarappointment_calendar")
    if request.method == "POST":
        return handle_post(model_admin, request, base, today)

    selected = parse_day(request.GET.get("tag"))
    month = selected.replace(day=1) if selected and "monat" not in request.GET else parse_month(request.GET.get("monat"), today)
    if selected is None or selected.replace(day=1) != month:
        selected = today if today.replace(day=1) == month else None

    weeks = calendar.Calendar().monthdatescalendar(month.year, month.month)
    first, last = weeks[0][0], weeks[-1][-1]
    entries = {}
    for entry in CalendarAppointment.objects.filter(date__range=(first, last)).order_by("date", "start_time", "pk"):
        entries.setdefault(entry.date, []).append(entry)
    closed_model = unavailable_model()
    blocked = blocked_days(first, last)

    rows = []
    for week in weeks:
        cells = []
        for day in week:
            day_entries = entries.get(day, [])
            _, state = public_status(day, day_entries, day in blocked, today)
            cells.append({
                "day": day, "number": day.day, "in_month": day.month == month.month,
                "today": day == today, "selected": day == selected, "count": len(day_entries),
                "blocked": day in blocked, "state": state, "url": page_url(base, month, day),
                "label": f"{WEEKDAY_NAMES[day.weekday()]}, {day:%d.%m.%Y}"
                         + (f", {len(day_entries)} Belegung" + ("en" if len(day_entries) != 1 else "") if day_entries else "")
                         + (", gesperrt" if day in blocked else ""),
            })
        rows.append(cells)

    day_panel = None
    if selected is not None:
        day_entries = entries.get(selected, [])
        status, state = public_status(selected, day_entries, selected in blocked, today)
        start, end = suggested_times(selected, day_entries)
        confirm = request.GET.get("loeschen", "")
        day_panel = {
            "day": selected, "title": f"{WEEKDAY_NAMES[selected.weekday()]}, {selected:%d.%m.%Y}",
            "entries": [{"entry": entry, "confirm": str(entry.pk) == confirm,
                         "desktop": entry.source == CalendarAppointment.SOURCE_DESKTOP,
                         "confirm_url": page_url(base, month, selected, loeschen=entry.pk)} for entry in day_entries],
            "status": status, "state": state, "blocked": selected in blocked,
            "start": f"{start:%H:%M}", "end": f"{end:%H:%M}", "cancel_url": page_url(base, month, selected),
        }

    can = {
        "add": model_admin.has_add_permission(request),
        "delete": model_admin.has_delete_permission(request),
        "block": closed_model is not None and request.user.has_perm(f"{closed_model._meta.app_label}.add_unavailableday"),
        "unblock": closed_model is not None and request.user.has_perm(f"{closed_model._meta.app_label}.delete_unavailableday"),
    }
    context = {
        **model_admin.admin_site.each_context(request),
        "title": "Kalender", "opts": model_admin.model._meta,
        "month_title": f"{MONTHS[month.month - 1]} {month.year}",
        "weekdays": WEEKDAYS, "rows": rows, "panel": day_panel, "can": can,
        "previous_url": page_url(base, shift_month(month, -1)), "next_url": page_url(base, shift_month(month, 1)),
        "today_url": page_url(base, today.replace(day=1), today),
        "list_url": reverse(f"{model_admin.admin_site.name}:service_calendar_calendarappointment_changelist") + "?o=1.2",
        "closed_list_url": _closed_list_url(model_admin, closed_model),
    }
    return TemplateResponse(request, "admin/service_calendar/calendar.html", context)


def _closed_list_url(model_admin, model):
    if model is None:
        return ""
    try:
        return reverse(f"{model_admin.admin_site.name}:{model._meta.app_label}_unavailableday_changelist")
    except NoReverseMatch:
        return ""
