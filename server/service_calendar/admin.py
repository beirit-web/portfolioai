from django.contrib import admin
from django.core.exceptions import PermissionDenied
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


@admin.register(CalendarClosedDay)
class CalendarClosedDayAdmin(admin.ModelAdmin):
    list_display = ("date", "note")
    search_fields = ("note",)
    date_hierarchy = "date"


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
    list_display = ("date", "time", "name", "format", "email_link", "handled", "created_at", "reply_button")
    inlines = (CalendarReplyInline,)
    list_filter = ("handled", "format", "date")
    list_editable = ("handled",)
    search_fields = ("name", "email", "message")
    date_hierarchy = "date"
    readonly_fields = ("reply_button", "calendar_button", "created_at", "date", "time", "name", "email_link", "phone_link",
                       "format", "message", "language", "privacy_consent_at")
    fields = (*readonly_fields, "handled")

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
