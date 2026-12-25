from django import forms
from django.contrib import admin
from django.core.exceptions import PermissionDenied
from django.db import models
from django.http import HttpResponseRedirect
from django.shortcuts import get_object_or_404
from django.urls import path, reverse
from django.utils.html import format_html

from .calendar_page import calendar_view, page_url
from .kontakt import email_link, telefon_link
from .models import CalendarAppointment, CalendarClosedDay, CalendarReply, CalendarRequest, ZweiFaktor
from .reply_mail import reply_view
from .visitor_mail import calendar_reply
from .zweifaktor_admin import ZweiFaktorAdmin


# Datum und Uhrzeit mit der Auswahl des Geräts statt Textfeld mit kleinen Hilfslinks.
NATIVE_DATE_TIME = {
    models.DateField: {"widget": forms.DateInput(attrs={"type": "date"}, format="%Y-%m-%d")},
    models.TimeField: {"widget": forms.TimeInput(attrs={"type": "time", "step": 300}, format="%H:%M")},
}


class ListTitle:
    """Überschrift der Liste ist ihr Name, nicht Djangos „… zur Änderung auswählen“."""

    def changelist_view(self, request, extra_context=None):
        return super().changelist_view(request, {"title": self.model._meta.verbose_name_plural, **(extra_context or {})})


def from_desktop(obj):
    return obj is not None and obj.source == CalendarAppointment.SOURCE_DESKTOP


@admin.register(CalendarAppointment)
class CalendarAppointmentAdmin(ListTitle, admin.ModelAdmin):
    fields = ("date", "start_time", "end_time", "name", "topic", "address", "source")
    readonly_fields = ("source",)
    list_display = ("date", "start_time", "end_time", "name", "topic", "source")
    list_filter = ("source", "date")
    search_fields = ("name", "topic", "address")
    date_hierarchy = "date"
    ordering = ("date", "start_time")
    formfield_overrides = NATIVE_DATE_TIME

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


@admin.register(CalendarClosedDay)
class CalendarClosedDayAdmin(ListTitle, admin.ModelAdmin):
    list_display = ("date", "note")
    search_fields = ("note",)
    date_hierarchy = "date"
    formfield_overrides = NATIVE_DATE_TIME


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
class CalendarRequestAdmin(ListTitle, admin.ModelAdmin):
    # Das Anliegen und die Telefonnummer stehen schon in der Liste; erledigt wird eine Anfrage beim Antworten.
    list_display = ("date", "time", "name", "message_start", "format", "email_link", "phone_link", "handled",
                    "created_at", "reply_button")
    inlines = (CalendarReplyInline,)
    list_filter = ("handled",)
    search_fields = ("name", "email", "message")
    date_hierarchy = "date"
    readonly_fields = ("reply_button", "calendar_button", "name", "message", "date", "time", "format", "email_link",
                       "phone_link", "created_at", "language", "privacy_consent_at")
    fields = (*readonly_fields, "handled")

    @admin.display(description="Anliegen")
    def message_start(self, obj):
        return obj.message if len(obj.message) <= 90 else obj.message[:90].rsplit(" ", 1)[0] + " …"

    @admin.display(description="Antworten")
    def reply_button(self, obj):
        if not obj.pk:
            return "-"
        return format_html('<a class="button" href="{}">Per E-Mail antworten</a>',
                           reverse(f"{self.admin_site.name}:service_calendar_calendarrequest_reply", args=[obj.pk]))

    @admin.display(description="Kalender")
    def calendar_button(self, obj):
        # Öffnet den Wunschtag im Kalender, das Formular „Neue Belegung“ ist schon ausgefüllt.
        if not obj.pk:
            return "-"
        base = reverse(f"{self.admin_site.name}:service_calendar_calendarappointment_calendar")
        return format_html('<a class="button" href="{}">Im Kalender eintragen</a>',
                           page_url(base, obj.date.replace(day=1), obj.date, anfrage=obj.pk))

    # Am Handy antippen: anrufen oder eine E-Mail schreiben.
    @admin.display(description="E-Mail", ordering="email")
    def email_link(self, obj):
        return email_link(obj.email)

    @admin.display(description="Telefon")
    def phone_link(self, obj):
        return telefon_link(obj.phone)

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


admin.site.register(ZweiFaktor, ZweiFaktorAdmin)
