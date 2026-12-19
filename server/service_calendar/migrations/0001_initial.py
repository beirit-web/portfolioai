from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [migrations.CreateModel(
        name="CalendarAppointment",
        fields=[
            ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("date", models.DateField(verbose_name="Datum")),
            ("start_time", models.TimeField(verbose_name="Beginn")),
            ("end_time", models.TimeField(verbose_name="Ende")),
        ],
        options={
            "ordering": ["date", "start_time", "pk"],
            "verbose_name": "Termin", "verbose_name_plural": "Termine",
            # Django 4.2 in the service image only knows "check"; "condition" needs 5.1.
            "constraints": [models.CheckConstraint(check=models.Q(end_time__gt=models.F("start_time")), name="calendar_end_after_start")],  # pyright: ignore[reportCallIssue]
        },
    )]
