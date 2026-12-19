from pathlib import Path

from django.conf import settings
from django.contrib import admin
from django.core.exceptions import PermissionDenied
from django.http import HttpResponseRedirect
from django.shortcuts import get_object_or_404
from django.urls import path, reverse
from django.utils import timezone
from django.utils.html import format_html

from .calendar_page import calendar_view
from .models import CalendarAppointment, CalendarReply, CalendarRequest
from .reply_mail import LANGUAGE_BRAND, Reply, reply_view

WEEKDAYS = {"de": ("Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"), "ru": ("пн", "вт", "ср", "чт", "пт", "сб", "вс")}
REQUEST_LABELS = {
    "de": {"subject": "Ihre Terminanfrage für {day}", "day": "Wunschtag", "time": "Wunschzeit ab", "format": "Gesprächsform",
           "formats": {"person": "Persönlich", "phone": "Telefonisch", "online": "Online"}},
    "ru": {"subject": "Ваша заявка на встречу: {day}", "day": "Желаемый день", "time": "Время с", "format": "Формат встречи",
           "formats": {"person": "Лично", "phone": "По телефону", "online": "Онлайн"}},
}


def language_logo():
    """The icon of the language-services site, which the service image also serves at its root."""
    logo = Path(getattr(settings, "BASE_DIR", ".")) / "service_preparation/public/apple-touch-icon.png"
    return logo.read_bytes() if logo.is_file() else None


def calendar_reply(request_obj):
    lang = request_obj.language if request_obj.language in REQUEST_LABELS else "de"
    labels = REQUEST_LABELS[lang]
    day = f"{WEEKDAYS[lang][request_obj.date.weekday()]}, {request_obj.date:%d.%m.%Y}"
    return Reply(
        recipient=request_obj.email, name=request_obj.name, lang=lang,
        default_subject=labels["subject"].format(day=day), brand=LANGUAGE_BRAND,
        received=timezone.localtime(request_obj.created_at).strftime("%d.%m.%Y"),
        quote_rows=[(labels["day"], day), (labels["time"], f"{request_obj.time:%H:%M}"),
                    (labels["format"], labels["formats"].get(request_obj.format, request_obj.format))],
        quote_text=request_obj.message, logo=language_logo, logo_preview_url="/apple-touch-icon.png",
    )

def from_desktop(obj):
    return obj is not None and obj.source == CalendarAppointment.SOURCE_DESKTOP


@admin.register(CalendarAppointment)
class CalendarAppointmentAdmin(admin.ModelAdmin):
    fields = ("date", "start_time", "end_time", "name", "topic", "address", "source")
    readonly_fields = ("source",)
    list_display = ("date", "start_time", "end_time", "name", "topic", "source")
    list_filter = ("source", "date")
    search_fields = ("name", "topic", "address")
    date_hierarchy = "date"
    ordering = ("date", "start_time")
    save_on_top = True

    def get_urls(self):
        page = path("kalender/", self.admin_site.admin_view(self.calendar),
                    name="service_calendar_calendarappointment_calendar")
        return [page, *super().get_urls()]

    def calendar(self, request):
        return calendar_view(self, request)

    # Entries from the desktop calendar are changed there: the next sync would undo an edit here.
    def has_change_permission(self, request, obj=None):
        return super().has_change_permission(request, obj) and not from_desktop(obj)

    def has_delete_permission(self, request, obj=None):
        return super().has_delete_permission(request, obj) and not from_desktop(obj)

    def changelist_view(self, request, extra_context=None):
        # The menu entry opens the phone-friendly calendar; the plain list stays
        # one tap away ("Alle Belegungen als Liste") and keeps its filters.
        if request.method == "GET" and not request.GET:
            return HttpResponseRedirect(reverse(f"{self.admin_site.name}:service_calendar_calendarappointment_calendar"))
        return super().changelist_view(request, extra_context)


class CalendarReplyInline(admin.TabularInline):
    model = CalendarReply
    extra = 0
    can_delete = False
    fields = ("sent_at", "subject", "body", "sent_by")
    readonly_fields = fields
    verbose_name_plural = "Gesendete Antworten"

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(CalendarRequest)
class CalendarRequestAdmin(admin.ModelAdmin):
    list_display = ("date", "time", "name", "format", "email", "handled", "created_at", "reply_button")
    inlines = (CalendarReplyInline,)
    list_filter = ("handled", "format", "date")
    list_editable = ("handled",)
    search_fields = ("name", "email", "message")
    date_hierarchy = "date"
    readonly_fields = ("reply_button", "created_at", "date", "time", "name", "email", "phone", "format", "message", "language", "privacy_consent_at")
    fields = (*readonly_fields, "handled")

    @admin.display(description="Antworten")
    def reply_button(self, obj):
        if not obj.pk:
            return "-"
        return format_html('<a class="button" href="{}">Per E-Mail antworten</a>',
                           reverse(f"{self.admin_site.name}:service_calendar_calendarrequest_reply", args=[obj.pk]))

    def get_urls(self):
        reply = path("<int:object_id>/reply/", self.admin_site.admin_view(self.reply),
                     name="service_calendar_calendarrequest_reply")
        return [reply, *super().get_urls()]

    def reply(self, request, object_id):
        request_obj = get_object_or_404(CalendarRequest, pk=object_id)
        if not self.has_change_permission(request, request_obj):
            raise PermissionDenied

        def save(subject, body):
            CalendarReply.objects.create(request=request_obj, subject=subject, body=body, sent_by=request.user)
            request_obj.handled = True
            request_obj.save(update_fields=["handled"])

        return reply_view(self, request, request_obj, calendar_reply(request_obj),
                          previous=request_obj.replies.all(), save=save, original=request_obj.message)

    def has_add_permission(self, request):
        # Requests only come from the public calendar.
        return False
