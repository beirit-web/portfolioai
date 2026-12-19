from django.db import migrations, models

OLD = {
    "short_description": "Dashboard-Demo für erlaubniskonforme Wohnungssuche mit Suchprofilen, Quellenverwaltung und Matching-Score.",
    "situation": "Wohnungsangebote aus unterschiedlichen erlaubten Quellen sollten gesammelt, bewertet und übersichtlich verwaltet werden.",
    "implementation": "Umsetzung als React/Vite-Frontend mit Django-REST-Backend, Suchprofilen, Quellenverwaltung, Angebotsstatus und Scoring-Logik.",
    "result": "Die Oberfläche zeigt passende Angebote, Kontaktstatus und Suchfilter in einem nutzbaren Dashboard.",
    "features": "React und Vite\nDjango REST Framework\nSuchprofile\nMatching-Scoring\nDemo-Daten",
}
NEW = {
    "short_description": "Dashboard für die Wohnungssuche am Bodensee: Filter, Suchprofile, Match-Score und Merkliste, gezeigt mit erfundenen Angeboten.",
    "situation": "Wer eine Wohnung sucht, verliert schnell den Überblick: Welche passt zum Budget, welche ist schon gemerkt und wen habe ich bereits angeschrieben?",
    "implementation": "Eine React-Oberfläche mit Vite zeigt Angebote, Filter und Merkliste. Django speichert Suchprofile und gemerkte Wohnungen getrennt für jedes Konto.",
    "result": "Passende Wohnungen stehen oben, gemerkte behalten Status und Notiz, und die Nachricht an den Vermieter ist schnell vorbereitet.",
    "features": "\n".join((
        "Match-Score | Vergleicht jedes Angebot mit den eigenen Wünschen und nennt die Gründe.",
        "Filter und Sortierung | Nach Ort, Miete und Text suchen, die passendsten Wohnungen zuerst.",
        "Merkliste | Wohnungen merken und mit Status und Notiz versehen.",
        "Nachricht an Vermieter | Der Text wird aus den eigenen Angaben vorbereitet.",
        "Suchprofile im Konto | Wünsche und Suchorte bleiben nach der Anmeldung gespeichert.",
        "Mobile Ansicht | Alle Funktionen sind auch auf dem Handy bedienbar.",
    )),
}


def replace_texts(apps, schema_editor, old, new):
    projects = apps.get_model("pages", "Project").objects.using(schema_editor.connection.alias)
    for field, text in new.items():
        # Texts changed in the admin stay as they are.
        projects.filter(slug="wohnungssuche-bodensee", **{field: old[field]}).update(**{field: text})


def forwards(apps, schema_editor):
    replace_texts(apps, schema_editor, OLD, NEW)


def backwards(apps, schema_editor):
    replace_texts(apps, schema_editor, NEW, OLD)


class Migration(migrations.Migration):
    dependencies = [("pages", "0067_housing_refresh_kind")]
    operations = [
        migrations.AlterField(
            model_name="project", name="features",
            field=models.TextField("Funktionen", blank=True, default="", help_text="Eine Funktion pro Zeile, mit Erklärung: Titel | kurzer Text."),
        ),
        migrations.RunPython(forwards, backwards),
    ]
