"""Start page of the service administration: what needs attention today, and the lists used every day."""

from django import template
from django.urls import NoReverseMatch, reverse
from django.utils import timezone
from django.utils.html import format_html, format_html_join

from ..apps import archived_models
from ..models import CalendarAppointment, CalendarClosedDay, CalendarRequest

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

    closed = CalendarClosedDay.objects.filter(date__gte=today)
    next_closed = closed.order_by("date").first()
    cards.append({
        "title": "Gesperrte Tage", "value": str(closed.count()),
        "detail": f"Nächster: {day_label(next_closed.date)}" if next_closed else "Kein Tag ist gesperrt.",
        "actions": [("Tage verwalten", admin_url("service_calendar_calendarclosedday_changelist")),
                    ("Tag sperren", admin_url("service_calendar_calendarappointment_calendar"))],
    })
    return cards


def archive(user):
    """The old booking system's lists, folded away: still needed to look up or delete entries.

    A customer with an account could still write a contact request, so unfinished ones are counted."""
    links, notice = [], ""
    for name, model in archived_models():
        meta = model._meta
        url = admin_url(f"{meta.app_label}_{meta.model_name}_changelist")
        if not url or user is None or not user.has_perm(f"{meta.app_label}.view_{meta.model_name}"):
            continue
        links.append((url, meta.verbose_name_plural, model.objects.count()))
        if name == "ChatMessage":
            count = model.objects.filter(handled=False).count()
            notice = f" · Offene Kontaktanfragen: {count}" if count else ""
    if not links:
        return ""
    return format_html(
        '<details class="service-overview__archive"><summary>Archiv{}</summary>'
        '<p class="service-overview__detail">Listen des alten Buchungssystems. Sie wirken nicht auf den Kalender.</p>'
        '<div class="service-overview__actions">{}</div></details>', notice,
        format_html_join("", '<a href="{}">{} ({})</a>', links))


@register.simple_tag(takes_context=True)
def service_overview(context):
    today = timezone.localdate()
    cards = format_html_join("", '<article class="service-overview__card{}"><h3>{}</h3>'
                             '<p class="service-overview__value">{}</p><p class="service-overview__detail">{}</p>'
                             '<div class="service-overview__actions">{}</div></article>', (
        (" is-attention" if card.get("attention") else "", card["title"], card["value"], card["detail"],
         format_html_join("", '<a class="{}" href="{}">{}</a>', (
             ("service-overview__primary" if index == 0 else "service-overview__secondary", url, label)
             for index, (label, url) in enumerate(card["actions"]) if url)))
        for card in overview_cards(today)))
    # Am Handy steht der Schnellzugriff hier; der Ordnerbaum mit allen Bereichen liegt zugeklappt darunter.
    # Passwort und Website fehlen dort in der Kopfzeile.
    extra = [("Passwort ändern", admin_url("password_change"), None), ("Website", context.get("site_url") or "/", None)]
    return format_html(
        '<section class="service-overview" aria-labelledby="service-overview-title">'
        '<div class="service-overview__head"><h2 id="service-overview-title">Auf einen Blick</h2>'
        '<p>Stand: {}</p></div><div class="service-overview__cards">{}</div>'
        '<nav class="service-overview__phone-links" aria-label="Schnellzugriff">{}</nav>{}</section>',
        day_label(today), cards, quicklinks(extra), archive(context.get("user")))


def quicklinks(extra=()):
    """The lists used every day; the open requests carry their number."""
    count = CalendarRequest.objects.filter(handled=False).count()
    links = [
        ("Terminanfragen", admin_url("service_calendar_calendarrequest_changelist", OPEN_REQUESTS), count),
        ("Kalender", admin_url("service_calendar_calendarappointment_calendar"), None),
        ("Gesperrte Tage", admin_url("service_calendar_calendarclosedday_changelist"), None),
        ("Benutzerkonten", admin_url("auth_user_changelist"), None),
        *extra,
    ]
    return format_html('<div class="admin-tree-quicklinks service-quicklinks">{}</div>', format_html_join("", "{}", (
        (format_html('<a href="{}">{}{}</a>', url, label,
                     format_html(' <span class="service-quicklinks__badge" aria-label="{} offen">{}</span>', badge, badge)
                     if badge else ""),)
        for label, url, badge in links if url)))


@register.simple_tag
def service_quicklinks():
    return quicklinks()
