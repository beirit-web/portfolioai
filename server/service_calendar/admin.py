from django.contrib import admin
from .models import CalendarAppointment

@admin.register(CalendarAppointment)
class CalendarAppointmentAdmin(admin.ModelAdmin):
    fields = ("date", "start_time", "end_time")
    list_display = ("date", "start_time", "end_time")
    list_filter = ("date",)
    date_hierarchy = "date"
    ordering = ("date", "start_time")
    save_on_top = True
