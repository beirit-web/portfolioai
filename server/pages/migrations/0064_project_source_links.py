from django.db import migrations


SOURCE_ROOT = "https://github.com/beirit-web/portfolioai/tree/main/"
SOURCE_FOLDERS = {
    "sprachdienstleistungen": "apps/deutsch-live",
    "online-shop": "server/shop",
    "wohnungssuche-bodensee": "apps/wohnungssuche",
    "enbt-botanic": "server/botanic",
    "vertragsgenerator": "server/contracts",
    "trainer-max": "server/assets/portfolio/trainer-max",
}


def forwards(apps, schema_editor):
    """Link each project to its public source; keep addresses set in the admin."""
    projects = apps.get_model("pages", "Project").objects.using(schema_editor.connection.alias)
    for slug, folder in SOURCE_FOLDERS.items():
        projects.filter(slug=slug, github_url="").update(github_url=SOURCE_ROOT + folder)


class Migration(migrations.Migration):
    dependencies = [("pages", "0063_hide_grade_calculator")]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
