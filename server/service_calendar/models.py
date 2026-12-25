from datetime import datetime, timedelta

from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

from .zweifaktor_modell import ZweiFaktorModell


class CalendarAppointment(models.Model):
    # Separate from legacy customer records. The public calendar reads only the
    # times; name, topic and address are notes for the administration.
    SOURCE_ADMIN, SOURCE_DESKTOP = "admin", "desktop"
    date = models.DateField("Datum")
    start_time = models.TimeField("Beginn")
    end_time = models.TimeField("Ende")
    name = models.CharField("Name", max_length=120, blank=True)
    topic = models.CharField("Thema", max_length=200, blank=True)
    address = models.CharField("Adresse", max_length=250, blank=True)
    source = models.CharField("Eingetragen über", max_length=10, default=SOURCE_ADMIN, editable=False, choices=[
        (SOURCE_ADMIN, "Verwaltung"), (SOURCE_DESKTOP, "Desktop-Kalender"),
    ])
    # The id of the entry in the desktop calendar; empty for entries made here.
    external_id = models.CharField(max_length=64, unique=True, null=True, blank=True, editable=False)

    class Meta:
        ordering = ["date", "start_time", "pk"]
        verbose_name = "Kalender-Belegung"
        verbose_name_plural = "Kalender-Belegungen"
        # Django 4.2 in the service image only knows "check"; "condition" needs 5.1.
        constraints = [models.CheckConstraint(  # pyright: ignore[reportCallIssue]
            check=models.Q(end_time__gt=models.F("start_time")),
            name="calendar_end_after_start",
        )]

    def clean(self):
        super().clean()
        if not (self.date and self.start_time and self.end_time):
            return
        if self.end_time <= self.start_time:
            raise ValidationError({"end_time": "Das Ende muss nach dem Beginn am selben Tag liegen."})
        start = datetime.combine(self.date, self.start_time)
        end = datetime.combine(self.date, self.end_time)
        for other in type(self).objects.filter(date=self.date).exclude(pk=self.pk):
            if (start < datetime.combine(other.date, other.end_time) + timedelta(hours=1)
                    and end + timedelta(hours=1) > datetime.combine(other.date, other.start_time)):
                raise ValidationError("Zwischen zwei Terminen muss mindestens eine Stunde Abstand liegen.")

    def __str__(self):
        label = f"{self.date:%d.%m.%Y} · {self.start_time:%H:%M}–{self.end_time:%H:%M}"
        return f"{label} · {self.name}" if self.name else label


class CalendarClosedDay(models.Model):
    """A whole day closed by the administration, such as a holiday.

    The public calendar reads only the date; the note stays in the administration."""
    date = models.DateField("Datum", unique=True)
    note = models.CharField("Hinweis", max_length=255, blank=True)

    class Meta:
        ordering = ["date"]
        verbose_name = "Gesperrter Tag"
        verbose_name_plural = "Gesperrte Tage"

    def __str__(self):
        return f"{self.date:%d.%m.%Y}" + (f" · {self.note}" if self.note else "")


class CalendarRequest(models.Model):
    """A visitor's non-binding request for a day shown as available."""
    created_at = models.DateTimeField("Eingegangen", auto_now_add=True)
    date = models.DateField("Wunschtag")
    time = models.TimeField("Wunschzeit ab")
    name = models.CharField("Name", max_length=120)
    email = models.EmailField("E-Mail", max_length=254)
    phone = models.CharField("Telefon", max_length=40, blank=True)
    format = models.CharField("Gesprächsform", max_length=20, choices=[
        ("person", "Persönlich"), ("phone", "Telefonisch"), ("online", "Online"),
    ])
    message = models.TextField("Anliegen", max_length=2000)
    language = models.CharField("Sprache der Seite", max_length=5, default="de")
    privacy_consent_at = models.DateTimeField("Datenschutz bestätigt")
    handled = models.BooleanField("Erledigt", default=False)

    class Meta:
        ordering = ["handled", "date", "time", "pk"]
        verbose_name = "Terminanfrage"
        verbose_name_plural = "Terminanfragen"

    def __str__(self):
        return f"{self.date:%d.%m.%Y} · {self.time:%H:%M} · {self.name}"


class CalendarReply(models.Model):
    """A reply sent from the administration to the visitor of a calendar request."""
    request = models.ForeignKey(CalendarRequest, on_delete=models.CASCADE, related_name="replies", verbose_name="Terminanfrage")
    subject = models.CharField("Betreff", max_length=150)
    body = models.TextField("Antwort")
    sent_at = models.DateTimeField("Gesendet am", auto_now_add=True)
    sent_by = models.ForeignKey("auth.User", on_delete=models.SET_NULL, null=True, blank=True,
                                related_name="+", verbose_name="Gesendet von")

    class Meta:
        ordering = ["sent_at", "pk"]
        verbose_name = "Antwort"
        verbose_name_plural = "Antworten"

    def __str__(self):
        return f"{timezone.localtime(self.sent_at):%d.%m.%Y %H:%M} · {self.subject}"


class Versuchszaehler(models.Model):
    """Zählt Versuche je Absender: falsche Passwörter und Terminanfragen (siehe begrenzung.py).

    Der Schlüssel ist ein Hash, etwa aus IP-Adresse und Benutzername; gespeichert werden
    weder Adressen noch Namen im Klartext.
    """
    schluessel = models.CharField("Schlüssel", max_length=64, unique=True)
    anzahl = models.PositiveIntegerField("Anzahl", default=0)
    ablauf = models.DateTimeField("Gültig bis", db_index=True)

    class Meta:
        verbose_name = "Versuchszähler"
        verbose_name_plural = "Versuchszähler"

    def __str__(self):
        return f"{self.anzahl} Versuche bis {timezone.localtime(self.ablauf):%d.%m.%Y %H:%M}"


class ZweiFaktor(ZweiFaktorModell):
    """Zweiter Schritt bei der Anmeldung: ein Code aus einer Authenticator-App (siehe zweifaktor.py)."""
