from django.apps import AppConfig


class ShopConfig(AppConfig):
    """Der Shop ist entfernt; Modelle und Admin bleiben für bereits gespeicherte Anfragen."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "shop"
    verbose_name = "Torten- und Kuchen-Shop"
