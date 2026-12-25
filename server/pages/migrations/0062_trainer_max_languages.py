from importlib import import_module

from django.db import migrations

FIRST = import_module("pages.migrations.0061_trainer_max_project").TRAINER_MAX
# The demo now comes in Russian, Ukrainian, German and English.
LANGUAGES = {
    "short_description": "Landingpage für einen Fitness- und Boxtrainer auf Russisch, Ukrainisch, Deutsch und Englisch: Angebote, häufige Fragen und eine Anmeldung, deren Telegram-Nachricht Python direkt im Browser zusammenstellt.",
    "implementation": FIRST["implementation"].replace(
        "Eine einzelne HTML-Seite mit eigenem CSS für Handy, Tablet und Desktop.",
        "Eine russische HTML-Seite mit eigenem CSS für Handy, Tablet und Desktop; ein Skript erzeugt daraus die ukrainische, deutsche und englische Fassung und bricht ab, wenn eine Übersetzung fehlt.",
    ),
}


def replace_texts(apps, schema_editor, old, new):
    projects = apps.get_model("pages", "Project").objects.using(schema_editor.connection.alias)
    for field, text in new.items():
        # Texts changed in the admin stay as they are.
        projects.filter(slug="trainer-max", **{field: old[field]}).update(**{field: text})


def forwards(apps, schema_editor):
    replace_texts(apps, schema_editor, FIRST, LANGUAGES)


def backwards(apps, schema_editor):
    replace_texts(apps, schema_editor, LANGUAGES, {field: FIRST[field] for field in LANGUAGES})


class Migration(migrations.Migration):
    dependencies = [("pages", "0061_trainer_max_project")]
    operations = [migrations.RunPython(forwards, backwards)]
