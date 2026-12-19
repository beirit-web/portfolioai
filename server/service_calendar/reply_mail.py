"""Replies from the administration to visitors: a branded e-mail, written and previewed in the admin.

Shared by the portfolio (contact requests) and the service image (calendar requests); it imports no
models, so the portfolio can use it without installing the calendar app. Every visitor value is escaped
by the templates. Sending only happens after the exact text was shown in the preview.
"""

import hashlib
import logging
from dataclasses import dataclass, field
from email.mime.image import MIMEImage
from typing import Callable

from django import forms
from django.conf import settings
from django.contrib import messages
from django.core.mail import EmailMultiAlternatives
from django.http import HttpResponseRedirect
from django.template.loader import render_to_string
from django.template.response import TemplateResponse

logger = logging.getLogger(__name__)

LOCAL_BACKENDS = {
    "django.core.mail.backends.console.EmailBackend",
    "django.core.mail.backends.locmem.EmailBackend",
    "django.core.mail.backends.filebased.EmailBackend",
    "django.core.mail.backends.dummy.EmailBackend",
}

LABELS = {
    "de": {
        "greeting": "Hallo {name},", "greeting_plain": "Hallo,", "closing": "Viele Grüße",
        "footer": "Diese E-Mail ist die Antwort auf Ihre Anfrage.", "quote": "Ihre Nachricht vom {date}",
    },
    "ru": {
        "greeting": "Здравствуйте, {name}!", "greeting_plain": "Здравствуйте!", "closing": "С уважением,",
        "footer": "Это письмо — ответ на Ваш запрос.", "quote": "Ваше сообщение от {date}",
    },
}

PORTFOLIO_BRAND = {
    "name": "Beirit Web", "tagline": "Webentwicklung & digitale Lösungen", "signature": "Eugen · Beirit Web",
    "accent": "#0075f6", "ink": "#0b1c47", "soft": "#f1f7ff", "soft_border": "#dbeafe", "border": "#dbe3ec",
    "page": "#f1f5f9", "logo_alt": "Beirit Web – Webentwicklung & digitale Lösungen", "logo_size": 112, "logo_radius": 0,
}

LANGUAGE_BRAND = {
    "name": "Dolmetsch- & Sprachdienstleistungen", "tagline": "Deutsch ↔ Russisch · persönlich, telefonisch und online",
    "signature": "Eugen", "accent": "#163d3b", "ink": "#163d3b", "soft": "#f2f8f4", "soft_border": "#cfe3d6",
    "border": "#d4dcd8", "page": "#f4f6f3", "logo_alt": "Dolmetsch- & Sprachdienstleistungen", "logo_size": 72,
    "logo_radius": 14,
    "ru": {"name": "Устный перевод и языковое сопровождение", "tagline": "Немецкий ↔ русский · лично, по телефону и онлайн",
           "signature": "Евгений", "logo_alt": "Устный перевод и языковое сопровождение"},
}


class ReplyForm(forms.Form):
    subject = forms.CharField(label="Betreff", max_length=150)
    body = forms.CharField(label="Antwort", min_length=5, max_length=10000,
                           widget=forms.Textarea(attrs={"rows": 12, "class": "vLargeTextField"}),
                           help_text="Anrede, Gruß, Signatur und die ursprüngliche Anfrage fügt die E-Mail selbst hinzu.")


def preview_token(subject, body):
    """Ties "send" to the text that was previewed; any later change needs a new preview."""
    return hashlib.sha256(f"{subject}\0{body}".encode()).hexdigest()[:32]


@dataclass
class Reply:
    """What a reply needs from the request it answers."""
    recipient: str
    name: str
    lang: str
    default_subject: str
    brand: dict
    received: str
    quote_text: str = ""
    quote_rows: list = field(default_factory=list)
    logo: Callable[[], bytes | None] = lambda: None
    logo_preview_url: str = ""

    @property
    def labels(self):
        return LABELS.get(self.lang, LABELS["de"])

    @property
    def localized_brand(self):
        return {**self.brand, **self.brand.get(self.lang, {})}

    def context(self, subject, body, logo_src):
        labels = self.labels
        greeting = labels["greeting"].format(name=self.name) if self.name else labels["greeting_plain"]
        return {
            "lang": self.lang if self.lang in LABELS else "de", "subject": subject, "body": body,
            "greeting": greeting, "labels": labels, "brand": self.localized_brand, "logo_src": logo_src,
            "quote_label": labels["quote"].format(date=self.received), "quote_rows": self.quote_rows,
            "quote_text": self.quote_text,
        }

    def text(self, subject, body):
        labels, brand = self.labels, self.localized_brand
        greeting = labels["greeting"].format(name=self.name) if self.name else labels["greeting_plain"]
        quote = [labels["quote"].format(date=self.received)]
        quote += [f"{label}: {value}" for label, value in self.quote_rows]
        if self.quote_text:
            quote += ["", self.quote_text]
        return "\n".join([greeting, "", body, "", labels["closing"], brand["signature"], "", "—", *quote,
                          "", brand["name"], brand["tagline"]])

    def preview_html(self, subject, body):
        return render_to_string("emails/reply_card.html", self.context(subject, body, self.logo_preview_url))

    def send(self, subject, body):
        """Send the branded reply; False (with a log line, without the address) when mail is not possible."""
        if not self.recipient:
            return False
        if settings.EMAIL_BACKEND not in LOCAL_BACKENDS and not getattr(settings, "EMAIL_HOST", ""):
            return False
        try:
            logo = self.logo()
            html = render_to_string("emails/reply.html", self.context(subject, body, "cid:reply-logo" if logo else ""))
            owner = getattr(settings, "CONTACT_EMAIL", "")
            mail = EmailMultiAlternatives(subject, self.text(subject, body), settings.DEFAULT_FROM_EMAIL,
                                          [self.recipient], reply_to=[owner] if owner else None)
            mail.attach_alternative(html, "text/html")
            if logo:
                mail.mixed_subtype = "related"
                image = MIMEImage(logo, _subtype="png")
                image.add_header("Content-ID", "<reply-logo>")
                image.add_header("Content-Disposition", "inline", filename="logo.png")
                mail.attach(image)
            return mail.send(fail_silently=False) == 1
        except Exception as error:
            logger.warning("Reply mail failed (%s)", type(error).__name__)
            return False


def reply_view(model_admin, request, obj, reply, *, previous, save, original):
    """Admin page: write, preview, then send. "save(subject, body)" records a sent reply."""
    opts = model_admin.model._meta
    change_url = "../change/"
    form = ReplyForm(request.POST or None, initial={"subject": reply.default_subject})
    preview, token = "", ""
    if request.method == "POST" and form.is_valid():
        subject, body = form.cleaned_data["subject"].strip(), form.cleaned_data["body"].strip()
        token = preview_token(subject, body)
        if request.POST.get("action") == "send":
            if request.POST.get("preview_token") != token:
                messages.warning(request, "Der Text wurde nach der Vorschau geändert. Bitte die neue Vorschau prüfen.")
            elif reply.send(subject, body):
                save(subject, body)
                messages.success(request, f"Die Antwort wurde an {reply.recipient} gesendet.")
                return HttpResponseRedirect(change_url)
            else:
                messages.error(request, "Die E-Mail konnte nicht gesendet werden. Der Text bleibt erhalten; bitte später erneut senden.")
        preview = reply.preview_html(subject, body)
    context = {
        **model_admin.admin_site.each_context(request), "opts": opts, "original": obj,
        "title": "Antworten", "form": form, "preview": preview, "preview_token": token, "reply": reply,
        "previous": previous, "original_text": original, "change_url": change_url,
        "has_view_permission": model_admin.has_view_permission(request, obj),
    }
    return TemplateResponse(request, "admin/reply_form.html", context)
