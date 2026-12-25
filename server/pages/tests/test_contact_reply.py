from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase, override_settings
from django.urls import reverse

from pages.admin import contact_parts
from pages.models import ChatMessage, ContactReply
from service_calendar.reply_mail import preview_token

TEXT = (
    "Kontaktformular Beirit Web\n"
    "Name: Erika Beispiel\n"
    "E-Mail: erika@example.test\n"
    "Betreff: Anfrage zu einer Website\n\n"
    "Ich hätte gern ein Angebot für eine kleine Website."
)
BODY = "danke für Ihre Nachricht. Ich melde mich morgen mit einem Angebot."


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
                   DEFAULT_FROM_EMAIL="kontakt@example.test", CONTACT_EMAIL="owner@example.test")
class ContactReplyTests(TestCase):
    """Contact requests are answered from the admin with a branded mail."""

    def setUp(self):
        self.message = ChatMessage.objects.create(
            lang="de", contact_email="erika@example.test", client_hash="fictional", text=TEXT)
        self.user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(self.user)
        self.url = reverse("admin:pages_chatmessage_reply", args=[self.message.pk])

    def post(self, action, body=BODY, subject="Re: Anfrage zu einer Website", token=None):
        data = {"subject": subject, "body": body, "action": action}
        if token is not None:
            data["preview_token"] = token
        return self.client.post(self.url, data)

    def test_contact_text_is_split_into_name_subject_and_message(self):
        self.assertEqual(contact_parts(self.message), (
            "Erika Beispiel", "Anfrage zu einer Website", "Ich hätte gern ein Angebot für eine kleine Website."))

    def test_form_suggests_a_subject_and_preview_sends_nothing(self):
        self.assertContains(self.client.get(self.url), 'value="Re: Anfrage zu einer Website"')
        response = self.post("preview")
        self.assertContains(response, "Hallo Erika Beispiel,")
        self.assertContains(response, "Eugen · Beirit Web")
        self.assertEqual(len(mail.outbox), 0)
        self.assertFalse(ContactReply.objects.exists())

    def test_send_after_preview_mails_logo_records_reply_and_marks_done(self):
        response = self.post("send", token=preview_token("Re: Anfrage zu einer Website", BODY))
        self.assertRedirects(response, reverse("admin:pages_chatmessage_change", args=[self.message.pk]),
                             fetch_redirect_response=False)
        sent = mail.outbox[0]
        self.assertEqual((sent.to, sent.reply_to), (["erika@example.test"], ["owner@example.test"]))
        self.assertIn("Hallo Erika Beispiel,", sent.body)
        self.assertIn("Ich hätte gern ein Angebot", sent.body)
        self.assertIn("cid:reply-logo", sent.alternatives[0][0])
        self.assertTrue(any(part.get("Content-ID") == "<reply-logo>" for part in sent.message().walk()))
        self.message.refresh_from_db()
        self.assertTrue(self.message.handled)
        self.assertEqual(self.message.replies.get().sent_by, self.user)

    def test_changed_text_needs_a_new_preview(self):
        response = self.post("send", body=BODY + " Nachtrag", token=preview_token("Re: Anfrage zu einer Website", BODY))
        self.assertContains(response, "nach der Vorschau geändert")
        self.assertEqual(len(mail.outbox), 0)
        self.assertFalse(ContactReply.objects.exists())

    def test_staff_without_change_permission_cannot_reply(self):
        reader = get_user_model().objects.create_user("reader", "reader@example.test", "Fictional-test-pass-42!", is_staff=True)
        self.client.force_login(reader)
        self.assertEqual(self.post("preview").status_code, 403)
