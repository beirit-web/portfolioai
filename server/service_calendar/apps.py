from django.apps import AppConfig, apps

# Listen des alten Buchungssystems im Service-Image. Die ersten beiden behandeln dasselbe
# wie der neue Kalender und bekommen deshalb einen Namen, der sie unterscheidet.
ARCHIVED_LISTS = {
    "Appointment": ("Alte Buchung (archiviert)", "Alte Buchungen (archiviert)"),
    "UnavailableDay": ("Alter Sperrtag (archiviert)", "Alte Sperrtage (archiviert)"),
    "CallbackRequest": None,
    "ChatMessage": None,
    "ChatReply": None,
    "AccountNotice": None,
    "AccountDocument": None,
    "InterpreterApplication": None,
}


def archived_models():
    """Die alten Listen dieser Installation als (Name, Modell); die isolierten Tests kennen nur einige."""
    for name in ARCHIVED_LISTS:
        try:
            yield name, apps.get_model("pages", name)
        except LookupError:
            continue


def hide_from_menu(model_admin):
    """Nimmt eine Liste aus dem Menü; ihre Seiten und Daten bleiben."""
    if model_admin is not None:
        model_admin.has_module_permission = lambda request: False


class ServiceCalendarConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "service_calendar"
    verbose_name = "Terminkalender"

    def ready(self):
        # Jede Anmeldung, auch in der Administration, startet eine neue Ruhezeit.
        from .login_activity import connect
        connect()
        # Zu viele falsche Passwörter sperren den Absender für 15 Minuten.
        from .anmeldesperre import connect as sperre_verbinden
        sperre_verbinden()
        # Mit eingeschalteter Zwei-Faktor-Anmeldung folgt dem Passwort ein Code aus der App.
        from .zweifaktor import connect as zweifaktor_verbinden
        zweifaktor_verbinden()
        # Die Startseite öffnet mit einer Übersicht über das, was zu erledigen ist.
        from django.contrib import admin
        admin.site.index_title = "Übersicht"
        # Ältere Kontaktanfragen bekommen dieselbe gestaltete Antwort-Mail wie Terminanfragen.
        from .brand_mail import language_logo
        from .legacy_contact import with_reply_button
        with_reply_button(admin.site, language_logo)
        # Die alten Listen verlassen das Menü; die Startseite verlinkt sie unter „Archiv“.
        # Alte Buchungen und Sperrtage erreichen den öffentlichen Kalender nicht, der für
        # beides die einzige Stelle ist. Gespeicherte Einträge bleiben in der Datenbank.
        for name, legacy in archived_models():
            names = ARCHIVED_LISTS[name]
            if names:
                legacy._meta.verbose_name, legacy._meta.verbose_name_plural = names
            hide_from_menu(admin.site._registry.get(legacy))
