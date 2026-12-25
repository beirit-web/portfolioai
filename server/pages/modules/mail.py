import logging
from pathlib import Path
from urllib.parse import quote

from django.conf import settings
from django.contrib.staticfiles import finders
from django.core.mail import EmailMessage
from django.template.loader import render_to_string

from service_calendar.brand_mail import NOTICE_TEMPLATE, PORTFOLIO_BRAND, can_send, deliver, notice_context

logger = logging.getLogger(__name__)


def send_notification_email(
  subject: str,
  body: str,
  to_email: str,
  *,
  from_email: str | None = None,
  reply_to: list[str] | None = None,
  attachments: list[tuple[str, bytes, str]] | None = None,
  html_body: str | None = None,
  inline_images: list[tuple[str, bytes, str]] | None = None,
):
  """
  Versendet eine einfache Benachrichtigungs-Mail. Fail-silent mit Logging.
  """
  if not to_email or not can_send():
    return False
  try:
    return deliver(
      subject, body, to_email, from_email=from_email, reply_to=reply_to,
      html=html_body, images=inline_images or (), attachments=attachments or (),
    )
  except Exception as exc:
    logger.warning("Notification mail failed (%s)", type(exc).__name__)
    return False


def send_contact_notification_email(*, name, email, subject, message, text_body):
  """Gestaltete Kontakt-Benachrichtigung für den Inhaber; Inhalte von Besuchern bleiben maskiert."""
  html_body = None
  inline_images = []
  try:
    logo_path = finders.find("images/beirit-web-logo-180.png")
    if logo_path:
      inline_images.append(("beirit-web-logo", Path(logo_path).read_bytes(), "png"))
    reply_url = f"mailto:{quote(email, safe='@')}?subject={quote('Re: ' + subject, safe='')}"
    html_body = render_to_string(NOTICE_TEMPLATE, notice_context(
      PORTFOLIO_BRAND,
      titel="Neue Kontaktanfrage · Beirit Web",
      vorschau=f"Neue Nachricht von {name} über das Kontaktformular.",
      quelle="KONTAKTFORMULAR",
      ueberschrift="Eine neue Nachricht für dich.",
      name=name, email=email, mail_link=reply_url,
      haupt=("BETREFF", subject),
      nachricht=message,
      knopf="Nachricht beantworten", knopf_link=reply_url,
      hinweis="Du kannst auch direkt in deinem Mailprogramm auf „Antworten“ klicken.",
      fusszeile="Diese Benachrichtigung wurde über dein Kontaktformular erstellt.",
      logo_quelle="cid:beirit-web-logo" if inline_images else "",
    ))
  except Exception as exc:
    # Eine fehlende Datei oder Vorlage darf weder die gespeicherte Anfrage noch ihre Textmail verlieren.
    logger.warning("Contact mail styling failed (%s); using text", type(exc).__name__)
    inline_images = []
  return send_notification_email(
    f"Neue Portfolio-Nachricht: {subject}",
    text_body,
    getattr(settings, "CONTACT_EMAIL", ""),
    reply_to=[email],
    html_body=html_body,
    inline_images=inline_images,
  )


def send_account_verification_email(user, activation_url: str):
  """
  Versendet die Bestaetigungs-Mail fuer neue Konten.
  """
  if settings.EMAIL_BACKEND == "django.core.mail.backends.dummy.EmailBackend":
    return False
  to_email = (getattr(user, "email", "") or "").strip()
  if not to_email:
    return False

  timeout_seconds = int(getattr(settings, "EMAIL_VERIFICATION_TIMEOUT", 0) or 0)
  valid_for_days = max(1, (timeout_seconds + 86399) // 86400) if timeout_seconds else 3
  context = {
    "user": user,
    "activation_url": activation_url,
    "site_url": getattr(settings, "SITE_URL", ""),
    "valid_for_days": valid_for_days,
  }

  try:
    subject = render_to_string(
      "registration/email_verification_subject.txt",
      context,
    ).strip()
    body = render_to_string(
      "registration/email_verification_email.txt",
      context,
    )
    email = EmailMessage(
      subject=subject,
      body=body,
      from_email=settings.DEFAULT_FROM_EMAIL or to_email,
      to=[to_email],
    )
    return email.send(fail_silently=False) == 1
  except Exception as exc:
    logger.warning("Account verification mail failed (%s)", type(exc).__name__)
    return False
