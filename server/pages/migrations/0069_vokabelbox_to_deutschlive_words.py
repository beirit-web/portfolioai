from django.db import migrations

# Die Vokabelbox ist in „Meine Wörter“ von DeutschLive aufgegangen. Ersetzt werden nur die
# Textstellen, die Migration 0044 eingefügt hat; alles andere aus dem Admin bleibt unverändert.
REPLACEMENTS = (
    (
        "Die integrierte Vokabelbox bietet Wortsuche, Artikelfilter, Favoriten, "
        "Gelernt-Markierungen und ein Artikel-Quiz. Lernstand und Favoriten "
        "werden im jeweiligen Browser gespeichert.",
        "„Meine Wörter“ in DeutschLive bietet wichtige Wörter für Amt, Arzt, Wohnen und Alltag "
        "mit Artikel, Übersetzung, Suche und Übungen. Merkliste und Lernstand werden im "
        "jeweiligen Browser gespeichert.",
    ),
    (
        "Vokabelbox: Wortsuche, Artikelfilter, Favoriten und Artikel-Quiz",
        "Meine Wörter: Themen, Wortsuche, Merkliste und Übungen zu Bedeutung und Artikel",
    ),
    (" Mit integriertem Vokabelbox-Lernmodul.", " Mit „Meine Wörter“ in DeutschLive."),
)
FIELDS = ("short_description", "description", "implementation", "result", "features")


def replace_texts(apps, schema_editor, pairs):
    projects = apps.get_model("pages", "Project").objects.using(schema_editor.connection.alias)
    platform = projects.filter(slug="sprachdienstleistungen").first()
    if not platform:
        return
    changed = []
    for field in FIELDS:
        value = getattr(platform, field) or ""
        for old, new in pairs:
            value = value.replace(old, new)
        if value != getattr(platform, field):
            setattr(platform, field, value)
            changed.append(field)
    if changed:
        platform.save(update_fields=[*changed, "updated_at"])


def forwards(apps, schema_editor):
    replace_texts(apps, schema_editor, REPLACEMENTS)


def backwards(apps, schema_editor):
    replace_texts(apps, schema_editor, [(new, old) for old, new in REPLACEMENTS])


class Migration(migrations.Migration):
    dependencies = [("pages", "0068_housing_project_texts")]
    operations = [migrations.RunPython(forwards, backwards)]
