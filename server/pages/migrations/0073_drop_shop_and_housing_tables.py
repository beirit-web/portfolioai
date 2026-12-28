from django.db import migrations

# Abhängige Tabellen zuerst.
SHOP_TABLES = ("shop_cakeorderitem", "shop_cakeorder", "shop_cakeproduct", "shop_ordersubmissionbudget")
HOUSING_MODELS = (
    "HousingSavedListing", "HousingSearchProfile", "HousingSearchLocation", "HousingTokenRevocation",
    "HousingLakeOffer", "HousingLakeRefresh", "HousingApiBudget",
)
PERSONAL_TABLES = (
    "shop_cakeorder", "pages_housingsavedlisting", "pages_housingsearchprofile", "pages_housingsearchlocation",
)


def drop_shop(apps, schema_editor):
    """Die App shop ist entfernt; ihre Tabellen kann daher nur eine andere App löschen."""
    connection = schema_editor.connection
    with connection.cursor() as cursor:
        tables = set(connection.introspection.table_names(cursor))
        for table in PERSONAL_TABLES:
            if table in tables:
                cursor.execute(f"SELECT COUNT(*) FROM {schema_editor.quote_name(table)}")
                if cursor.fetchone()[0]:
                    raise RuntimeError(f"{table} enthält noch Daten von Personen; es wurde nichts gelöscht.")
    for table in SHOP_TABLES:
        if table in tables:
            schema_editor.execute(f"DROP TABLE {schema_editor.quote_name(table)}")
    schema_editor.execute("DELETE FROM django_migrations WHERE app = 'shop'")

    # Damit verschwinden auch die Berechtigungen der entfernten Modelle.
    types = apps.get_model("contenttypes", "ContentType").objects.using(connection.alias)
    types.filter(app_label="shop").delete()
    types.filter(app_label="pages", model__in=[name.lower() for name in HOUSING_MODELS]).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("pages", "0072_hide_removed_projects"),
        ("admin", "0003_logentry_add_action_flag_choices"),
        ("auth", "0012_alter_user_first_name_max_length"),
        ("contenttypes", "0002_remove_content_type_name"),
    ]
    operations = [
        migrations.RunPython(drop_shop),
        *(migrations.DeleteModel(name=name) for name in HOUSING_MODELS),
    ]
