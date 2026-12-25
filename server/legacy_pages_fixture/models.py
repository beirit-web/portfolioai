from django.db import models


class ChatMessage(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    lang = models.CharField(max_length=4, default="de")
    user = models.ForeignKey("auth.User", on_delete=models.SET_NULL, null=True, blank=True)
    contact_email = models.EmailField(blank=True, default="")
    client_hash = models.CharField(max_length=128)
    text = models.TextField()
    handled = models.BooleanField(default=False)

    class Meta:
        verbose_name = "Kontaktanfrage"
        verbose_name_plural = "Kontaktanfragen"


class UnavailableDay(models.Model):
    # Like the service image: the same day may be stored once per person.
    date = models.DateField()
    note = models.CharField(max_length=255, blank=True)


class ChatReply(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    client_hash = models.CharField(max_length=128)
    text = models.TextField()
    delivered = models.BooleanField(default=False)

    class Meta:
        verbose_name = "Kontaktantwort"
        verbose_name_plural = "Kontaktantworten"
