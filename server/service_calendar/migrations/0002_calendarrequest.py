from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("service_calendar", "0001_initial")]
    operations = [migrations.CreateModel(
        name="CalendarRequest",
        fields=[
            ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("created_at", models.DateTimeField(auto_now_add=True, verbose_name="Eingegangen")),
            ("date", models.DateField(verbose_name="Wunschtag")),
            ("time", models.TimeField(verbose_name="Wunschzeit ab")),
            ("name", models.CharField(max_length=120, verbose_name="Name")),
            ("email", models.EmailField(max_length=254, verbose_name="E-Mail")),
            ("phone", models.CharField(blank=True, max_length=40, verbose_name="Telefon")),
            ("format", models.CharField(choices=[("person", "Persönlich"), ("phone", "Telefonisch"), ("online", "Online")], max_length=20, verbose_name="Gesprächsform")),
            ("message", models.TextField(max_length=2000, verbose_name="Anliegen")),
            ("language", models.CharField(default="de", max_length=5, verbose_name="Sprache der Seite")),
            ("privacy_consent_at", models.DateTimeField(verbose_name="Datenschutz bestätigt")),
            ("handled", models.BooleanField(default=False, verbose_name="Erledigt")),
        ],
        options={"ordering": ["handled", "date", "time", "pk"], "verbose_name": "Terminanfrage", "verbose_name_plural": "Terminanfragen"},
    )]
