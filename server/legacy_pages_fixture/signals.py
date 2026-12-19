from django.core.mail import send_mail
from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import ChatReply


@receiver(post_save, sender=ChatReply)
def plain_notice(sender, instance, created, **_kwargs):
    # Like the service image: every saved answer sends a plain notice mail.
    if created:
        send_mail("Neue Antwort in Ihrem Konto", instance.text, None, ["notice@example.test"])
