from contextlib import redirect_stdout
from io import StringIO
from email import policy
from email.parser import BytesParser
from urllib.parse import parse_qs, urlsplit
from unittest.mock import patch

from django.core import mail
from django.test import SimpleTestCase, override_settings

from pages.modules.mail import send_contact_notification_email, send_notification_email


@override_settings(EMAIL_HOST="", DEFAULT_FROM_EMAIL="noreply@example.com")
class PortfolioNotificationMailTests(SimpleTestCase):
    @override_settings(EMAIL_BACKEND="django.core.mail.backends.console.EmailBackend")
    def test_console_demo_notification_does_not_open_smtp(self):
        output = StringIO()
        with patch("smtplib.SMTP") as smtp, redirect_stdout(output):
            sent = send_notification_email("Demo-Kontakt", "Beispielnachricht", "demo@example.com")
        self.assertTrue(sent)
        self.assertIn("Beispielnachricht", output.getvalue())
        smtp.assert_not_called()

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_local_notification_backend_needs_no_smtp_host(self):
        with patch("smtplib.SMTP") as smtp:
            sent = send_notification_email("Demo-Kontakt", "Beispielnachricht", "demo@example.com")
        self.assertTrue(sent)
        self.assertEqual(mail.outbox[0].to, ["demo@example.com"])
        smtp.assert_not_called()

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend")
    def test_unconfigured_smtp_stays_disabled(self):
        with patch("smtplib.SMTP") as smtp:
            self.assertFalse(send_notification_email("Demo-Kontakt", "Beispielnachricht", "demo@example.com"))
        smtp.assert_not_called()


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="website@example.com",
    CONTACT_EMAIL="kontakt@example.com",
)
class ContactNotificationMailTests(SimpleTestCase):
    def send_contact(self, **overrides):
        values = {
            "name": "Erika Beispiel",
            "email": "erika@example.com",
            "subject": "Frage zum Projekt",
            "message": "Guten Tag,\n\nwie wurde das Projekt umgesetzt?\nViele Grüße",
            "text_body": "Kontaktformular Beirit Web\nFiktive Anfrage",
        }
        return send_contact_notification_email(**{**values, **overrides})

    def test_mail_contains_text_html_and_embedded_logo(self):
        self.assertTrue(self.send_contact())
        message = mail.outbox[0]
        self.assertEqual(message.to, ["kontakt@example.com"])
        self.assertEqual(message.from_email, "website@example.com")
        self.assertEqual(message.reply_to, ["erika@example.com"])
        parsed = BytesParser(policy=policy.default).parsebytes(message.message().as_bytes())
        self.assertEqual(parsed.get_content_type(), "multipart/related")
        plain = parsed.get_body(preferencelist=("plain",))
        html = parsed.get_body(preferencelist=("html",)).get_content()
        self.assertIn("Fiktive Anfrage", plain.get_content())
        self.assertIn('src="cid:beirit-web-logo"', html)
        self.assertIn("Guten Tag,<br><br>", html)
        self.assertIn("Erika Beispiel", html)
        self.assertIn("Frage zum Projekt", html)
        self.assertIn("Nachricht beantworten", html)
        images = [part for part in parsed.walk() if part.get_content_type() == "image/png"]
        self.assertEqual(len(images), 1)
        self.assertEqual(images[0]["Content-ID"], "<beirit-web-logo>")
        self.assertEqual(images[0].get_content_disposition(), "inline")
        self.assertTrue(images[0].get_payload(decode=True).startswith(b"\x89PNG\r\n\x1a\n"))
        self.assertNotIn('src="https://', html)

    def test_visitor_html_is_escaped_and_reply_subject_is_url_encoded(self):
        subject = '<b>Projekt</b> &cc=someone@example.com'
        self.assertTrue(self.send_contact(
            name='<img src=x onerror="alert(1)">',
            subject=subject,
            message='<script>alert("test")</script>\nZweite Zeile',
        ))
        html = mail.outbox[0].alternatives[0].content
        self.assertNotIn('<img src=x', html)
        self.assertNotIn('<script>', html)
        self.assertNotIn('<b>Projekt</b>', html)
        self.assertIn('&lt;script&gt;', html)
        self.assertIn('<br>Zweite Zeile', html)
        from html.parser import HTMLParser

        links = []

        class LinkParser(HTMLParser):
            def handle_starttag(self, tag, attrs):
                if tag == "a":
                    links.append(dict(attrs)["href"])

        LinkParser().feed(html)
        for link in links:
            url = urlsplit(link)
            self.assertEqual(url.scheme, "mailto")
            self.assertEqual(url.path, "erika@example.com")
            self.assertEqual(parse_qs(url.query), {"subject": ["Re: " + subject]})

    def test_missing_logo_keeps_branded_html_and_text(self):
        with patch("pages.modules.mail.finders.find", return_value=None):
            self.assertTrue(self.send_contact())
        self.assertIn("BEIRIT", mail.outbox[0].alternatives[0].content)
        self.assertNotIn("cid:beirit-web-logo", mail.outbox[0].alternatives[0].content)
        self.assertEqual(mail.outbox[0].attachments, [])

    def test_styling_failure_falls_back_to_text_without_logging_visitor_data(self):
        with patch("pages.modules.mail.render_to_string", side_effect=RuntimeError("private-content")), \
                self.assertLogs("pages.modules.mail", level="WARNING") as logs:
            self.assertTrue(self.send_contact())
        self.assertEqual(mail.outbox[0].alternatives, [])
        self.assertEqual(mail.outbox[0].attachments, [])
        self.assertIn("Fiktive Anfrage", mail.outbox[0].body)
        self.assertNotIn("private-content", " ".join(logs.output))
