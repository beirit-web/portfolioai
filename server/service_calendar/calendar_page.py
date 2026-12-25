"""Kalenderseite der Verwaltung, fürs Handy gemacht: Belegungen sehen, eintragen und löschen.

Der öffentliche Kalender zeigt nur die freien Zeiten eines Tages. Diese Seite zeigt die
Belegungen selbst, daneben, was Besucher an dem Tag sehen, und die offenen Terminanfragen.
"""

import calendar
from datetime import date, datetime, time, timedelta

from django.contrib import messages
from django.core.exceptions import PermissionDenied, ValidationError
from django.http import HttpResponseRedirect
from django.template.response import TemplateResponse
from django.urls import reverse
from django.utils import timezone
from django.utils.http import urlencode

from .kontakt import telefon_ziel
from .models import CalendarAppointment, CalendarClosedDay, CalendarRequest
from .views import BOOKING_HORIZON, blocked_days, free_windows

WEEKDAYS = ("Mo", "Di", "Mi", "Do", "Fr", "Sa", "So")
WEEKDAY_NAMES = ("Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag")
MONTHS = ("Januar", "Februar", "März", "April", "Mai", "Juni", "Juli",
          "August", "September", "Oktober", "November", "Dezember")
BLOCK_NOTE = "Im Kalender gesperrt"
ADD_CLOSED_DAY = "service_calendar.add_calendarclosedday"
VIEW_CLOSED_DAY = "service_calendar.view_calendarclosedday"
DELETE_CLOSED_DAY = "service_calendar.delete_calendarclosedday"
VIEW_REQUEST = "service_calendar.view_calendarrequest"
YEARS = range(2000, 2101)  # Neighbouring months of every other year still exist.
DETAIL_FIELDS = {"name": 120, "topic": 200, "address": 250}


def day_label(value):
    return f"{WEEKDAYS[value.weekday()]}, {value:%d.%m.%Y}"


def parse_month(value, today):
    try:
        year, month = (int(part) for part in value.split("-"))
        return date(year, month, 1) if year in YEARS else today.replace(day=1)
    except (AttributeError, ValueError):
        return today.replace(day=1)


def parse_day(value):
    try:
        day = date.fromisoformat(value)
    except (TypeError, ValueError):
        return None
    return day if day.year in YEARS else None


def parse_time(value):
    try:
        return time.fromisoformat(value) if value else None
    except ValueError:
        return None


def shift_month(first, months):
    index = first.year * 12 + first.month - 1 + months
    return date(index // 12, index % 12 + 1, 1)


def occupied_times(appointments):
    return [(entry.start_time, entry.end_time) for entry in appointments]


def windows_text(windows):
    """For example "09:00–11:00, 13:00–14:00 und ab 16:00"."""
    parts = [f"{start:%H:%M}–{end:%H:%M}" if end else f"ab {start:%H:%M}" for start, end in windows]
    return " und ".join(filter(None, (", ".join(parts[:-1]), parts[-1])))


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
    windows = free_windows(day, occupied_times(appointments))
    if not windows:
        return "Voll belegt – öffentlich keine Anfrage mehr möglich", "full"
    return f"Öffentlich: frei {windows_text(windows)} Uhr", "open"


def eine_stunde_spaeter(day, start):
    """Das Ende einer einstündigen Belegung; spät am Abend höchstens bis 23:59."""
    end = (datetime.combine(day, start) + timedelta(hours=1)).time()
    return end if end > start else time(23, 59)


def suggested_times(day, appointments):
    """Vorschlag für das Formular: die erste öffentlich freie Zeit des Tages, für eine Stunde."""
    windows = free_windows(day, occupied_times(appointments))
    start = windows[0][0] if windows else time(9)
    return start, eine_stunde_spaeter(day, start)


def anfrage_zum_uebernehmen(request, wert):
    """Die Terminanfrage, deren Angaben ins Formular „Neue Belegung“ kommen sollen.

    In der Adresse steht nur die Nummer der Anfrage, nie der Name: Namen gehören nicht in Logs."""
    if not wert or not str(wert).isdigit() or not request.user.has_perm(VIEW_REQUEST):
        return None
    anfrage = CalendarRequest.objects.filter(pk=wert).first()
    return anfrage if anfrage is not None and anfrage.date.year in YEARS else None


def vorlage_aus_anfrage(anfrage):
    """Wunschtag, Uhrzeit, Name und Gesprächsform der Anfrage als ausgefülltes Formular."""
    return {"start": f"{anfrage.time:%H:%M}", "end": f"{eine_stunde_spaeter(anfrage.date, anfrage.time):%H:%M}",
            "name": anfrage.name[:DETAIL_FIELDS["name"]], "topic": anfrage.get_format_display(), "address": ""}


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

    if action == "add":
        if not model_admin.has_add_permission(request):
            raise PermissionDenied
        start, end = parse_time(request.POST.get("start_time")), parse_time(request.POST.get("end_time"))
        details = {key: " ".join(request.POST.get(key, "").split())[:limit] for key, limit in DETAIL_FIELDS.items()}
        # Shown again after an error. Not put into an address: names do not belong in logs.
        entered = {"start": f"{start:%H:%M}" if start else "", "end": f"{end:%H:%M}" if end else "", **details}
        if start is None or end is None:
            messages.error(request, "Bitte Beginn und Ende als Uhrzeit angeben.")
            return month_response(model_admin, request, base, today, month, day, entered)
        if CalendarAppointment.objects.filter(date=day, start_time=start, end_time=end, **details).exists():
            # Sent twice, for example by a second tap on a slow connection.
            messages.success(request, f"Bereits gespeichert: {day_label(day)}, {start:%H:%M}–{end:%H:%M} Uhr.")
            return HttpResponseRedirect(back)
        entry = CalendarAppointment(date=day, start_time=start, end_time=end, **details)
        try:
            entry.full_clean()
        except ValidationError as error:
            messages.error(request, f"Nicht gespeichert: {error_text(error)}")
            return month_response(model_admin, request, base, today, month, day, entered)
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

    if action in {"block", "unblock"}:
        if action == "block":
            if not request.user.has_perm(ADD_CLOSED_DAY):
                raise PermissionDenied
            CalendarClosedDay.objects.get_or_create(date=day, defaults={"note": BLOCK_NOTE})
            messages.success(request, f"{day_label(day)} ist jetzt ganz gesperrt. Öffentlich geschlossen.")
        else:
            if not request.user.has_perm(DELETE_CLOSED_DAY):
                raise PermissionDenied
            CalendarClosedDay.objects.filter(date=day).delete()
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

    anfrage = anfrage_zum_uebernehmen(request, request.GET.get("anfrage"))
    if anfrage is not None:
        return month_response(model_admin, request, base, today, anfrage.date.replace(day=1), anfrage.date,
                              vorlage=(anfrage, vorlage_aus_anfrage(anfrage)))

    selected = parse_day(request.GET.get("tag"))
    month = selected.replace(day=1) if selected and "monat" not in request.GET else parse_month(request.GET.get("monat"), today)
    if selected is None or selected.replace(day=1) != month:
        selected = today if today.replace(day=1) == month else None
    return month_response(model_admin, request, base, today, month, selected)


def month_response(model_admin, request, base, today, month, selected, entered=None, vorlage=None):
    """Der Monat mit dem gewählten Tag. "entered" behält ein Formular, das nicht gespeichert werden
    konnte; "vorlage" ist (Anfrage, Formular) mit den Angaben einer übernommenen Terminanfrage."""
    weeks = calendar.Calendar().monthdatescalendar(month.year, month.month)
    first, last = weeks[0][0], weeks[-1][-1]
    entries = {}
    for entry in CalendarAppointment.objects.filter(date__range=(first, last)).order_by("date", "start_time", "pk"):
        entries.setdefault(entry.date, []).append(entry)
    blocked = blocked_days(first, last)
    offene_anfragen = {}
    if request.user.has_perm(VIEW_REQUEST):
        for anfrage in CalendarRequest.objects.filter(handled=False, date__range=(first, last)).order_by("date", "time", "pk"):
            offene_anfragen.setdefault(anfrage.date, []).append(anfrage)

    rows = []
    for week in weeks:
        cells = []
        for day in week:
            day_entries = entries.get(day, [])
            anfragen = len(offene_anfragen.get(day, []))
            _, state = public_status(day, day_entries, day in blocked, today)
            cells.append({
                "day": day, "number": day.day, "in_month": day.month == month.month,
                "today": day == today, "selected": day == selected, "count": len(day_entries),
                "requests": anfragen, "blocked": day in blocked, "state": state, "url": page_url(base, month, day),
                "label": f"{WEEKDAY_NAMES[day.weekday()]}, {day:%d.%m.%Y}"
                         + (f", {len(day_entries)} Belegung" + ("en" if len(day_entries) != 1 else "") if day_entries else "")
                         + (", gesperrt" if day in blocked else "")
                         + (f", {anfragen} offene Anfrage" + ("n" if anfragen != 1 else "") if anfragen else ""),
            })
        rows.append(cells)

    day_panel = None
    if selected is not None:
        day_entries = entries.get(selected, [])
        status, state = public_status(selected, day_entries, selected in blocked, today)
        start, end = suggested_times(selected, day_entries)
        confirm = request.GET.get("loeschen", "")
        uebernommen = vorlage[0] if vorlage else None
        day_panel = {
            "day": selected, "title": f"{WEEKDAY_NAMES[selected.weekday()]}, {selected:%d.%m.%Y}",
            "entries": [{"entry": entry, "confirm": str(entry.pk) == confirm,
                         "desktop": entry.source == CalendarAppointment.SOURCE_DESKTOP,
                         "confirm_url": page_url(base, month, selected, loeschen=entry.pk)} for entry in day_entries],
            "status": status, "state": state, "blocked": selected in blocked,
            "requests": [{"anfrage": anfrage, "telefon": telefon_ziel(anfrage.phone),
                          "url": reverse(f"{model_admin.admin_site.name}:service_calendar_calendarrequest_change",
                                         args=[anfrage.pk]),
                          "uebernehmen_url": page_url(base, month, selected, anfrage=anfrage.pk),
                          "uebernommen": uebernommen is not None and anfrage.pk == uebernommen.pk}
                         for anfrage in offene_anfragen.get(selected, [])],
            "from_request": uebernommen,
            "form": entered or (vorlage[1] if vorlage else {"start": f"{start:%H:%M}", "end": f"{end:%H:%M}"}),
            "kept": entered is not None,
            "cancel_url": page_url(base, month, selected),
        }

    can = {
        "add": model_admin.has_add_permission(request),
        "delete": model_admin.has_delete_permission(request),
        "block": request.user.has_perm(ADD_CLOSED_DAY),
        "view_closed": request.user.has_perm(VIEW_CLOSED_DAY),
        "unblock": request.user.has_perm(DELETE_CLOSED_DAY),
        "view_requests": request.user.has_perm(VIEW_REQUEST),
    }
    context = {
        **model_admin.admin_site.each_context(request),
        "title": "Kalender", "opts": model_admin.model._meta,
        "month_title": f"{MONTHS[month.month - 1]} {month.year}",
        "weekdays": WEEKDAYS, "rows": rows, "panel": day_panel, "can": can,
        "previous_url": page_url(base, shift_month(month, -1)), "next_url": page_url(base, shift_month(month, 1)),
        "today_url": page_url(base, today.replace(day=1), today),
        "list_url": reverse(f"{model_admin.admin_site.name}:service_calendar_calendarappointment_changelist") + "?o=1.2",
        "closed_list_url": reverse(f"{model_admin.admin_site.name}:service_calendar_calendarclosedday_changelist"),
    }
    return TemplateResponse(request, "admin/service_calendar/calendar.html", context)
