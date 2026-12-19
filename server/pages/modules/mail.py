import logging
from email.mime.image import MIMEImage
from pathlib import Path
from urllib.parse import quote

from django.conf import settings
from django.contrib.staticfiles import finders
from django.core.mail import EmailMessage, EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone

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
  if not to_email:
    return False
  local_backends = {
    "django.core.mail.backends.console.EmailBackend",
    "django.core.mail.backends.locmem.EmailBackend",
    "django.core.mail.backends.filebased.EmailBackend",
    "django.core.mail.backends.dummy.EmailBackend",
  }
  if settings.EMAIL_BACKEND not in local_backends and not getattr(settings, "EMAIL_HOST", ""):
    return False
  try:
    email = EmailMultiAlternatives(
      subject=subject,
      body=body,
      from_email=from_email or settings.DEFAULT_FROM_EMAIL or to_email,
      to=[to_email],
      reply_to=reply_to,
    )
    if html_body:
      email.attach_alternative(html_body, "text/html")
    if inline_images:
      email.mixed_subtype = "related"
      for content_id, content, subtype in inline_images:
        image = MIMEImage(content, _subtype=subtype)
        image.add_header("Content-ID", f"<{content_id}>")
        image.add_header("Content-Disposition", "inline", filename=f"{content_id}.{subtype}")
        email.attach(image)
    for filename, content, mimetype in attachments or []:
      email.attach(filename, content, mimetype)
    return email.send(fail_silently=False) == 1
  except Exception as exc:
    logger.warning("Notification mail failed (%s)", type(exc).__name__)
    return False


def send_contact_notification_email(*, name, email, subject, message, text_body):
  """Brand the owner's contact notification; keep visitor content escaped."""
  html_body = None
  inline_images = []
  try:
    logo_path = finders.find("images/beirit-web-logo-180.png")
    if logo_path:
      inline_images.append(("beirit-web-logo", Path(logo_path).read_bytes(), "png"))
    html_body = render_to_string("emails/contact_notification.html", {
      "name": name,
      "email": email,
      "subject": subject,
      "message": message,
      "received_at": timezone.localtime().strftime("%d.%m.%Y · %H:%M %Z"),
      "reply_url": f"mailto:{quote(email, safe='@')}?subject={quote('Re: ' + subject, safe='')}",
      "has_logo": bool(inline_images),
    })
  except Exception as exc:
    # A missing asset/template must not lose the saved inquiry or its text mail.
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
