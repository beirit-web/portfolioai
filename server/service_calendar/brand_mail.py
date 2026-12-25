"""Gestaltete E-Mails beider Websites: Marken, Versand und die Benachrichtigung für den Inhaber.

Gemeinsam genutzt vom Portfolio (Kontaktformular) und vom Service-Image (Kalender); wie reply_mail.py
importiert es keine Modelle, damit das Portfolio es ohne die Kalender-App nutzen kann.
"""

from email.mime.image import MIMEImage
from pathlib import Path

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone

NOTICE_TEMPLATE = "emails/notice.html"

LOCAL_BACKENDS = {
    "django.core.mail.backends.console.EmailBackend",
    "django.core.mail.backends.locmem.EmailBackend",
    "django.core.mail.backends.filebased.EmailBackend",
    "django.core.mail.backends.dummy.EmailBackend",
}

PORTFOLIO_BRAND = {
    "name": "Beirit Web", "slogan": "Webentwicklung & digitale Lösungen", "unterschrift": "Eugen · Beirit Web",
    "inhaber": "Eugen", "schriftzug": ("BEIRIT", "WEB"),
    "akzent": "#0075f6", "link": "#0369a1", "schrift": "#0b1c47", "hell": "#f1f7ff", "hell_rahmen": "#dbeafe",
    "rahmen": "#dbe3ec", "seite": "#f1f5f9",
    "logo_text": "Beirit Web – Webentwicklung & digitale Lösungen", "logo_groesse": 112, "logo_rundung": 0,
}

LANGUAGE_BRAND = {
    "name": "Dolmetsch- & Sprachdienstleistungen", "slogan": "Deutsch ↔ Russisch · persönlich, telefonisch und online",
    "unterschrift": "Eugen", "inhaber": "Eugen",
    "akzent": "#163d3b", "link": "#1c625d", "schrift": "#163d3b", "hell": "#f2f8f4", "hell_rahmen": "#cfe3d6",
    "rahmen": "#d4dcd8", "seite": "#f4f6f3",
    "logo_text": "Dolmetsch- & Sprachdienstleistungen", "logo_groesse": 72, "logo_rundung": 14,
    "ru": {"name": "Устный перевод и языковое сопровождение", "slogan": "Немецкий ↔ русский · лично, по телефону и онлайн",
           "unterschrift": "Евгений", "logo_text": "Устный перевод и языковое сопровождение"},
}


def language_logo():
    """Das Symbol der Sprachdienstleistungs-Website, das das Service-Image auch im Wurzelverzeichnis ausliefert."""
    logo = Path(getattr(settings, "BASE_DIR", ".")) / "service_preparation/public/apple-touch-icon.png"
    return logo.read_bytes() if logo.is_file() else None


def can_send():
    """Lokale Test-Backends funktionieren immer; echter Versand braucht einen eingerichteten Mailserver."""
    return settings.EMAIL_BACKEND in LOCAL_BACKENDS or bool(getattr(settings, "EMAIL_HOST", ""))


def deliver(subject, text, recipient, *, from_email=None, reply_to=None, html=None, images=(), attachments=(),
            headers=None):
    """Sendet eine E-Mail mit Text, optional HTML und eingebetteten Bildern; Fehler gehen an den Aufrufer.

    "images" enthält (Content-ID, Bytes, Untertyp), "attachments" enthält (Dateiname, Bytes, Medientyp).
    """
    inline = []
    for content_id, content, subtype in images:
        image = MIMEImage(content, _subtype=subtype)
        image.add_header("Content-ID", f"<{content_id}>")
        image.add_header("Content-Disposition", "inline", filename=f"{content_id}.{subtype}")
        inline.append(image)
    # Bilder und Anhänge über den Konstruktor: Django nimmt dort MIME-Teile und (Name, Inhalt, Typ) an.
    message = EmailMultiAlternatives(subject, text, from_email or settings.DEFAULT_FROM_EMAIL or recipient,
                                     [recipient], reply_to=reply_to, headers=headers,
                                     attachments=[*inline, *attachments])
    if html:
        message.attach_alternative(html, "text/html")
    if inline:
        message.mixed_subtype = "related"
    return message.send(fail_silently=False) == 1


def notice_context(marke, *, titel, vorschau, quelle, ueberschrift, name, email, mail_link, haupt, zeilen=(),
                   nachricht, knopf, knopf_link, hinweis, fusszeile, logo_quelle=""):
    """Werte für NOTICE_TEMPLATE. "haupt" ist (Bezeichnung, Text) der hervorgehobenen Zeile; die Vorlage maskiert alles."""
    return {
        "marke": marke, "titel": titel, "vorschau": vorschau, "quelle": quelle, "ueberschrift": ueberschrift,
        "eingegangen_am": timezone.localtime().strftime("%d.%m.%Y · %H:%M %Z"),
        "name": name, "email": email, "mail_link": mail_link, "haupt_bezeichnung": haupt[0], "haupt_text": haupt[1],
        "zeilen": zeilen, "nachricht": nachricht, "knopf": knopf, "knopf_link": knopf_link, "hinweis": hinweis,
        "fusszeile": fusszeile, "logo_quelle": logo_quelle,
    }
