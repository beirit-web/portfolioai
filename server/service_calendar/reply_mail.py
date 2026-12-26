"""Antworten aus der Administration an Besucher: eine gestaltete E-Mail, im Admin geschrieben und als Vorschau gezeigt.

Gemeinsam genutzt vom Portfolio (Kontaktanfragen) und vom Service-Image (Terminanfragen); es importiert
keine Modelle, damit das Portfolio es ohne die Kalender-App nutzen kann. Alle Werte von Besuchern maskieren
die Vorlagen. Gesendet wird erst, nachdem genau dieser Text in der Vorschau zu sehen war.
"""

import hashlib
import logging
from dataclasses import dataclass, field
from typing import Callable

from django import forms
from django.conf import settings
from django.contrib import messages
from django.http import HttpResponseRedirect
from django.template.loader import render_to_string
from django.template.response import TemplateResponse

from .brand_mail import can_send, deliver

logger = logging.getLogger(__name__)

LABELS = {
    "de": {
        "anrede": "Hallo {name},", "anrede_ohne_name": "Hallo,", "gruss": "Viele Grüße",
        "fusszeile": "Diese E-Mail ist die Antwort auf Ihre Anfrage.", "zitat": "Ihre Nachricht vom {date}",
    },
    "ru": {
        "anrede": "Здравствуйте, {name}!", "anrede_ohne_name": "Здравствуйте!", "gruss": "С уважением,",
        "fusszeile": "Это письмо — ответ на Ваш запрос.", "zitat": "Ваше сообщение от {date}",
    },
}


class ReplyForm(forms.Form):
    subject = forms.CharField(label="Betreff", max_length=150)
    body = forms.CharField(label="Antwort", min_length=5, max_length=10000,
                           widget=forms.Textarea(attrs={"rows": 12, "class": "vLargeTextField"}),
                           help_text="Anrede, Gruß, Signatur und die ursprüngliche Anfrage fügt die E-Mail selbst hinzu.")


def preview_token(subject, body):
    """Bindet „Senden“ an den Text aus der Vorschau; jede spätere Änderung braucht eine neue Vorschau."""
    return hashlib.sha256(f"{subject}\0{body}".encode()).hexdigest()[:32]


@dataclass
class Reply:
    """Was eine Antwort von der beantworteten Anfrage braucht."""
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
    label_changes: dict = field(default_factory=dict)
    headers: dict | None = None

    @property
    def labels(self):
        return {**LABELS.get(self.lang, LABELS["de"]), **self.label_changes}

    @property
    def localized_brand(self):
        return {**self.brand, **self.brand.get(self.lang, {})}

    def context(self, subject, body, logo_src):
        labels = self.labels
        anrede = labels["anrede"].format(name=self.name) if self.name else labels["anrede_ohne_name"]
        return {
            "sprache": self.lang if self.lang in LABELS else "de", "betreff": subject, "text": body,
            "anrede": anrede, "texte": labels, "marke": self.localized_brand, "logo_quelle": logo_src,
            "zitat_titel": labels["zitat"].format(date=self.received), "zitat_zeilen": self.quote_rows,
            "zitat_text": self.quote_text,
        }

    def text(self, subject, body):
        labels, brand = self.labels, self.localized_brand
        anrede = labels["anrede"].format(name=self.name) if self.name else labels["anrede_ohne_name"]
        quote = [labels["zitat"].format(date=self.received)]
        quote += [f"{label}: {value}" for label, value in self.quote_rows]
        if self.quote_text:
            quote += ["", self.quote_text]
        return "\n".join([anrede, "", body, "", labels["gruss"], brand["unterschrift"], "", "—", *quote,
                          "", brand["name"], brand["slogan"]])

    def preview_html(self, subject, body):
        return render_to_string("emails/reply_card.html", self.context(subject, body, self.logo_preview_url))

    def send(self, subject, body):
        """Sendet die gestaltete Antwort; False (mit Logzeile, ohne Adresse), wenn kein Versand möglich ist."""
        if not self.recipient or not can_send():
            return False
        try:
            logo = self.logo()
            html = render_to_string("emails/reply.html", self.context(subject, body, "cid:reply-logo" if logo else ""))
            owner = getattr(settings, "CONTACT_EMAIL", "")
            return deliver(subject, self.text(subject, body), self.recipient, reply_to=[owner] if owner else None,
                           html=html, images=[("reply-logo", logo, "png")] if logo else (),
                           headers=self.headers)
        except Exception as error:
            logger.warning("Reply mail failed (%s)", type(error).__name__)
            return False


def preview_policy(response):
    """Mail-HTML gestaltet mit style-Attributen. Nur die Antwort mit Vorschau erlaubt sie;
    <style>-Blöcke und Skripte bleiben gesperrt, die übrige Richtlinie gilt unverändert."""
    policy = str(getattr(settings, "CONTENT_SECURITY_POLICY", "") or "")
    if not policy:
        return response
    header = ("Content-Security-Policy" if getattr(settings, "CONTENT_SECURITY_POLICY_ENFORCE", False)
              else "Content-Security-Policy-Report-Only")
    directives = [d.strip() for d in policy.split(";") if d.strip() and d.split()[0] != "style-src-attr"]
    response[header] = "; ".join([*directives, "style-src-attr 'unsafe-inline'"])
    return response


def reply_view(model_admin, request, obj, reply, *, previous, save, original):
    """Admin-Seite: schreiben, Vorschau, dann senden. "save(subject, body)" speichert eine gesendete Antwort."""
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
    response = TemplateResponse(request, "admin/reply_form.html", context)
    return preview_policy(response) if preview else response
