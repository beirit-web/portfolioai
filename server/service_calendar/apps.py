from django.apps import AppConfig, apps


def hide_from_menu(model_admin):
    """Leave a list out of the menu and the start page; its pages and data stay."""
    if model_admin is not None:
        model_admin.has_module_permission = lambda request: False


class ServiceCalendarConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "service_calendar"
    verbose_name = "Terminkalender"

    def ready(self):
        # The start page now opens with an overview of what needs attention.
        from django.contrib import admin
        admin.site.index_title = "Übersicht"
        # The older contact requests get the same styled e-mail reply as calendar requests.
        from .admin import language_logo
        from .legacy_contact import with_reply_button
        with_reply_button(admin.site, language_logo)
        # The service image keeps its old booking list, also called "Termine".
        # Entries there do not reach the public calendar, so name it as archive.
        try:
            legacy = apps.get_model("pages", "Appointment")
        except LookupError:
            return
        legacy._meta.verbose_name = "Alte Buchung (archiviert)"
        legacy._meta.verbose_name_plural = "Alte Buchungen (archiviert)"
        # Hidden from the menu and the start page, so the calendar is the one
        # place for occupied times. Stored entries stay in the database.
        hide_from_menu(admin.site._registry.get(legacy))
