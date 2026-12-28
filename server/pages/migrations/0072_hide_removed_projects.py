from django.db import migrations

SLUGS = ("online-shop", "trainer-max", "wohnungssuche-bodensee")


def forwards(apps, schema_editor):
    """Shop, Trainer Max und Wohnungssuche sind entfernt; ihre gespeicherten Texte bleiben erhalten."""
    projects = apps.get_model("pages", "Project").objects.using(schema_editor.connection.alias)
    projects.filter(slug__in=SLUGS).update(published=False, featured=False)


class Migration(migrations.Migration):
    dependencies = [("pages", "0071_remove_grade_calculator_project")]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
