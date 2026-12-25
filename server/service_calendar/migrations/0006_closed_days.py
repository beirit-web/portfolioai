from django.apps import apps as installed_apps
from django.db import migrations, models


def copy_old_closed_days(apps, schema_editor):
    """Take over the closed days of the service image's older list, once.

    The older list is only read: its rows stay as they are. Without it, as on a
    new database, there is nothing to copy. The image's own "pages" migrations
    are not part of this repository, so the table is looked up instead of
    naming a migration to depend on."""
    try:
        old = installed_apps.get_model("pages", "UnavailableDay")
    except LookupError:
        return
    connection = schema_editor.connection
    if old._meta.db_table not in connection.introspection.table_names():
        return
    # The older list may hold a day more than once; the first note that is not empty counts.
    notes = {}
    for day, note in old.objects.using(connection.alias).order_by("pk").values_list("date", "note"):
        notes[day] = notes.get(day) or note or ""
    closed = apps.get_model("service_calendar", "CalendarClosedDay").objects.using(connection.alias)
    for day, note in notes.items():
        closed.get_or_create(date=day, defaults={"note": note})


class Migration(migrations.Migration):

    dependencies = [
        ("service_calendar", "0005_appointment_details"),
    ]

    operations = [
        migrations.CreateModel(
            name="CalendarClosedDay",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("date", models.DateField(unique=True, verbose_name="Datum")),
                ("note", models.CharField(blank=True, max_length=255, verbose_name="Hinweis")),
            ],
            options={
                "verbose_name": "Gesperrter Tag",
                "verbose_name_plural": "Gesperrte Tage",
                "ordering": ["date"],
            },
        ),
        migrations.RunPython(copy_old_closed_days, migrations.RunPython.noop),
    ]
