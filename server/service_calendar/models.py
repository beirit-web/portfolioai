from datetime import datetime, timedelta

from django.core.exceptions import ValidationError
from django.db import models


class CalendarAppointment(models.Model):
    # Separate from legacy customer records. Store time blocks only.
    date = models.DateField("Datum")
    start_time = models.TimeField("Beginn")
    end_time = models.TimeField("Ende")

    class Meta:
        ordering = ["date", "start_time", "pk"]
        verbose_name = "Termin"
        verbose_name_plural = "Termine"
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
        return f"{self.date:%d.%m.%Y} · {self.start_time:%H:%M}–{self.end_time:%H:%M}"
