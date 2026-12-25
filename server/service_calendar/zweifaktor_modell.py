"""Felder der Zwei-Faktor-Einstellung, als Vorlage für die Tabelle beider Projekte."""

from django.db import models


class ZweiFaktorModell(models.Model):
    """Felder der Einstellung je Konto. Das Geheimnis braucht die App, um Codes zu erzeugen;
    Notfallcodes liegen nur als Hash vor."""
    benutzer = models.OneToOneField("auth.User", models.CASCADE, related_name="zweifaktor", verbose_name="Benutzer")
    geheimnis = models.CharField("Geheimnis", max_length=64)
    aktiv = models.BooleanField("Aktiv", default=False)
    letzter_schritt = models.BigIntegerField("Zuletzt verwendeter Zeitschritt", default=0)
    notfallcodes = models.JSONField("Notfallcodes (Hashes)", default=list, blank=True)
    eingerichtet_am = models.DateTimeField("Eingerichtet am", null=True, blank=True)

    class Meta:
        abstract = True
        verbose_name = "Zwei-Faktor-Anmeldung"
        verbose_name_plural = "Zwei-Faktor-Anmeldung"

    def __str__(self):
        return f"{self.benutzer} · {'aktiv' if self.aktiv else 'nicht aktiv'}"
