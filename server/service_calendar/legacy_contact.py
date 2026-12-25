"""Answer the service image's older contact requests with a styled e-mail.

The service image keeps its own list "Kontaktanfragen" (pages.ChatMessage),
written from the mailbox in a customer account. Its admin answers only into
that mailbox. This adds the same "write, preview, send" page the calendar
requests have; the answer also lands in the account mailbox as before.
Only the service image has pages.ChatReply, so the portfolio stays unchanged.
"""

from types import SimpleNamespace

from django.apps import apps
from django.contrib import admin
from django.core.exceptions import PermissionDenied
from django.shortcuts import get_object_or_404
from django.urls import path, reverse
from django.utils import timezone
from django.utils.html import format_html

from .brand_mail import LANGUAGE_BRAND
from .reply_mail import Reply, reply_view

SUBJECTS = {"de": "Antwort auf Ihre Nachricht", "ru": "Ответ на Ваше сообщение"}


def legacy_models():
    try:
        return apps.get_model("pages", "ChatMessage"), apps.get_model("pages", "ChatReply")
    except LookupError:
        return None


def recipient(message):
    return (message.contact_email or getattr(message.user, "email", "") or "").strip()


def contact_reply(message, logo):
    """The styled reply to one contact request."""
    lang = message.lang if message.lang in SUBJECTS else "de"
    user = message.user
    name = (user.get_full_name() or "").strip() if user else ""
    return Reply(
        recipient=recipient(message), name=name, lang=lang, default_subject=SUBJECTS[lang],
        brand=LANGUAGE_BRAND, received=timezone.localtime(message.created_at).strftime("%d.%m.%Y"),
        quote_text=message.text, logo=logo, logo_preview_url="/apple-touch-icon.png",
    )


def sent_before(reply_model, message):
    """Earlier answers to the same sender, in the shape the reply page lists."""
    return [SimpleNamespace(sent_at=item.created_at, subject="Antwort", body=item.text)
            for item in reply_model.objects.filter(client_hash=message.client_hash).order_by("created_at")]


def with_reply_button(site, logo):
    """Replace the registered admin of the older contact list by one with the reply page."""
    models = legacy_models()
    if models is None:
        return
    message_model, reply_model = models
    current = site._registry.get(message_model)
    if current is None:
        return
    base = type(current)
    url_name = f"{message_model._meta.app_label}_{message_model._meta.model_name}_reply"

    class ContactRequestAdmin(base):
        @staticmethod
        def _with_button(fields):
            return ("reply_button", *[name for name in fields if name != "reply_button"])

        def get_list_display(self, request):
            return (*super().get_list_display(request), "reply_button")

        def get_readonly_fields(self, request, obj=None):
            return self._with_button(super().get_readonly_fields(request, obj))

        def get_fieldsets(self, request, obj=None):
            fieldsets = [(name, dict(options)) for name, options in super().get_fieldsets(request, obj)]
            if fieldsets:
                fieldsets[0][1]["fields"] = self._with_button(fieldsets[0][1].get("fields", ()))
            return fieldsets

        @admin.display(description="Per E-Mail")
        def reply_button(self, obj):
            if not obj.pk or not recipient(obj):
                return "–"
            return format_html('<a class="button" href="{}">Per E-Mail antworten</a>',
                               reverse(f"{self.admin_site.name}:{url_name}", args=[obj.pk]))

        def get_urls(self):
            page = path("<int:object_id>/reply/", self.admin_site.admin_view(self.reply), name=url_name)
            return [page, *super().get_urls()]

        def reply(self, request, object_id):
            message = get_object_or_404(message_model, pk=object_id)
            if not self.has_change_permission(request, message):
                raise PermissionDenied

            def save(_subject, body):
                # bulk_create sends no post_save signal: the older app would
                # otherwise mail a second, plain "new answer" notice.
                reply_model.objects.bulk_create([reply_model(client_hash=message.client_hash, text=body)])
                message_model.objects.filter(pk=message.pk).update(handled=True)

            return reply_view(self, request, message, contact_reply(message, logo),
                              previous=sent_before(reply_model, message), save=save, original=message.text)

    site.unregister(message_model)
    site.register(message_model, ContactRequestAdmin)
