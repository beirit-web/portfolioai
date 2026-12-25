from django.db import migrations


def forwards(apps, schema_editor):
    """The standalone calculator moved out of this repository; keep its saved text."""
    projects = apps.get_model("pages", "Project").objects.using(schema_editor.connection.alias)
    projects.filter(slug="notenrechner").update(published=False, featured=False)


class Migration(migrations.Migration):
    dependencies = [("pages", "0062_trainer_max_languages")]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
