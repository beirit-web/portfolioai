from django.db import migrations

TRAINER_MAX = {
    "title": "Trainer Max",
    "short_description": "Russischsprachige Landingpage für einen Fitness- und Boxtrainer: Angebote, Preise, häufige Fragen und eine Anmeldung, deren Telegram-Nachricht Python direkt im Browser zusammenstellt.",
    "description": "Eigenständige Landingpage mit Python im Browser (PyScript und MicroPython vom eigenen Server) für einen erfundenen Trainer.",
    "situation": "Ein russisch- und ukrainischsprachiger Trainer in Helmstedt, Braunschweig und Wolfsburg braucht eine schnelle Seite fürs Handy, über die Interessierte ohne Konto und ohne Formular-Backend Kontakt aufnehmen.",
    "implementation": "Eine einzelne HTML-Seite mit eigenem CSS für Handy, Tablet und Desktop. Die Logik der Anmeldung ist in Python geschrieben und läuft mit PyScript und MicroPython im Browser. Bibliotheken, Schriften und Bilder liegen auf dem eigenen Server; strukturierte Daten und Open-Graph-Angaben bereiten Suche und Link-Vorschauen vor.",
    "result": "Besucher wählen Angebot, Stadt und Niveau, und die Seite formuliert daraus eine fertige Telegram-Nachricht. Formulardaten verlassen den Browser nicht; Impressum und Datenschutzerklärung sind als Vorlage enthalten.",
    "image_url": "/static/images/portfolio-previews/trainer-max-desktop.webp",
    "image_alt": "Trainer Max Desktop-Vorschau",
    "technologies": "HTML, CSS, Python",
    "features": "Python im Browser\nTelegram-Nachricht per Klick\nStrukturierte Daten\nMobile-first-Layout",
    "category": "Landingpage",
    "status": "demo",
    "status_label": "Browser-Demo",
    "live_url": "/static/portfolio/trainer-max/index.html",
    "featured": False,
    "published": True,
    "sort_order": 70,
}


def forwards(apps, schema_editor):
    projects = apps.get_model("pages", "Project").objects.using(schema_editor.connection.alias)
    projects.update_or_create(slug="trainer-max", defaults=TRAINER_MAX)


def backwards(apps, schema_editor):
    apps.get_model("pages", "Project").objects.using(schema_editor.connection.alias).filter(slug="trainer-max").delete()


class Migration(migrations.Migration):
    dependencies = [("pages", "0060_contact_reply")]
    operations = [migrations.RunPython(forwards, backwards)]
