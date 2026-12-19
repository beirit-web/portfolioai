"""Start page of the service administration: what needs attention today, and the lists used every day."""

from django import template
from django.apps import apps
from django.urls import NoReverseMatch, reverse
from django.utils import timezone
from django.utils.html import format_html, format_html_join

from ..models import CalendarAppointment, CalendarRequest

register = template.Library()

WEEKDAYS = ("Mo", "Di", "Mi", "Do", "Fr", "Sa", "So")
OPEN_REQUESTS = "?handled__exact=0"


def day_label(value):
    return f"{WEEKDAYS[value.weekday()]}, {value:%d.%m.%Y}"


def admin_url(name, query=""):
    try:
        return reverse(f"admin:{name}") + query
    except NoReverseMatch:
        return ""


def unavailable_days():
    """The image's own list of closed days; the public calendar honours it as well."""
    try:
        return apps.get_model("pages", "UnavailableDay")
    except LookupError:
        return None


def overview_cards(today=None):
    today = today or timezone.localdate()
    cards = []

    requests = CalendarRequest.objects.filter(handled=False)
    count = requests.count()
    first = requests.order_by("date", "time", "pk").first()
    cards.append({
        "title": "Offene Terminanfragen", "value": str(count), "attention": count > 0,
        "detail": f"Frühester Wunschtag: {day_label(first.date)}, ab {first.time:%H:%M} Uhr" if first
        else "Alle Anfragen sind erledigt.",
        "actions": [("Anfragen bearbeiten", admin_url("service_calendar_calendarrequest_changelist", OPEN_REQUESTS))],
    })

    upcoming = CalendarAppointment.objects.filter(date__gte=today)
    following = upcoming.order_by("date", "start_time", "pk").first()
    cards.append({
        "title": "Nächste Belegung", "value": day_label(following.date) if following else "Keine",
        "detail": f"{following.start_time:%H:%M}–{following.end_time:%H:%M} Uhr · {upcoming.count()} geplant" if following
        else "Es sind keine belegten Zeiten eingetragen.",
        "actions": [("Kalender öffnen", admin_url("service_calendar_calendarappointment_calendar"))],
    })

    model = unavailable_days()
    if model is not None:
        closed = model.objects.filter(date__gte=today)
        next_closed = closed.order_by("date").first()
        cards.append({
            "title": "Gesperrte Tage", "value": str(closed.count()),
            "detail": f"Nächster: {day_label(next_closed.date)}" if next_closed else "Kein Tag ist gesperrt.",
            "actions": [("Tage verwalten", admin_url("pages_unavailableday_changelist")),
                        ("Tag sperren", admin_url("service_calendar_calendarappointment_calendar"))],
        })
    return cards


@register.simple_tag
def service_overview():
    today = timezone.localdate()
    cards = format_html_join("", '<article class="service-overview__card{}"><h3>{}</h3>'
                             '<p class="service-overview__value">{}</p><p class="service-overview__detail">{}</p>'
                             '<div class="service-overview__actions">{}</div></article>', (
        (" is-attention" if card.get("attention") else "", card["title"], card["value"], card["detail"],
         format_html_join("", '<a class="{}" href="{}">{}</a>', (
             ("service-overview__primary" if index == 0 else "service-overview__secondary", url, label)
             for index, (label, url) in enumerate(card["actions"]) if url)))
        for card in overview_cards(today)))
    return format_html(
        '<section class="service-overview" aria-labelledby="service-overview-title">'
        '<div class="service-overview__head"><h2 id="service-overview-title">Auf einen Blick</h2>'
        '<p>Stand: {}</p></div><div class="service-overview__cards">{}</div></section>',
        day_label(today), cards)


@register.simple_tag
def service_quicklinks():
    """The lists used every day; the open requests carry their number."""
    count = CalendarRequest.objects.filter(handled=False).count()
    links = [
        ("Terminanfragen", admin_url("service_calendar_calendarrequest_changelist", OPEN_REQUESTS), count),
        ("Kalender", admin_url("service_calendar_calendarappointment_calendar"), None),
        ("Nicht verfügbare Tage", admin_url("pages_unavailableday_changelist"), None),
        ("Benutzerkonten", admin_url("auth_user_changelist"), None),
    ]
    return format_html('<div class="admin-tree-quicklinks service-quicklinks">{}</div>', format_html_join("", "{}", (
        (format_html('<a href="{}">{}{}</a>', url, label,
                     format_html(' <span class="service-quicklinks__badge" aria-label="{} offen">{}</span>', badge, badge)
                     if badge else ""),)
        for label, url, badge in links if url)))
