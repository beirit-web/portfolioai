from django.db import migrations


def forwards(apps, schema_editor):
    """Der Notenrechner ist aus DeutschLive entfernt; sein versteckter Projekteintrag wird nicht mehr gebraucht."""
    projects = apps.get_model("pages", "Project").objects.using(schema_editor.connection.alias)
    projects.filter(slug="notenrechner").delete()


class Migration(migrations.Migration):
    dependencies = [("pages", "0070_zweifaktor")]
    # Rückwärts bleibt der Eintrag gelöscht: sein Text lässt sich nicht wiederherstellen.
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
