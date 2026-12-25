from unittest.mock import patch

from django.core.cache import cache
from django.core import mail
from django.test import Client, TestCase, override_settings
from django.urls import reverse

from pages.models import ChatMessage
from pages.modules.mail import send_contact_notification_email


@override_settings(
    LOGIN_REQUIRED=False,
    CONTACT_RATE_LIMIT_COUNT=5,
    CONTACT_RATE_LIMIT_SECONDS=60,
    CONTACT_DUPLICATE_WINDOW_SECONDS=60,
)
class ContactApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        notification = patch("pages.contact_views.send_contact_notification_email")
        self.send_notification = notification.start()
        self.addCleanup(notification.stop)
        self.url = reverse("pages:contact_request_api")
        self.payload = {
            "name": "Erika Beispiel",
            "email": "erika@example.com",
            "subject": "Frage zum Projekt",
            "message": "Wie wurde die Anwendung aufgebaut?",
            "privacy_consent": "on",
            "company": "",
        }

    def test_only_post_can_submit_a_contact_request(self):
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 405)
        self.assertEqual(response["Allow"], "POST")
        self.assertFalse(ChatMessage.objects.exists())
        self.send_notification.assert_not_called()

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="website@example.com",
        CONTACT_EMAIL="kontakt@example.com",
    )
    def test_notification_uses_contact_recipient_and_visitor_reply_address(self):
        self.send_notification.side_effect = send_contact_notification_email

        response = self.client.post(self.url, self.payload)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(ChatMessage.objects.count(), 1)
        self.assertEqual(len(mail.outbox), 1)
        notification = mail.outbox[0]
        self.assertEqual(notification.to, ["kontakt@example.com"])
        self.assertEqual(notification.from_email, "website@example.com")
        self.assertEqual(notification.reply_to, [self.payload["email"]])
        self.assertIn(self.payload["subject"], notification.subject)
        self.assertIn(self.payload["message"], notification.body)
        self.assertIn(self.payload["message"], notification.alternatives[0].content)
        self.assertIn('src="cid:beirit-web-logo"', notification.alternatives[0].content)

    def test_mail_failure_keeps_the_saved_contact_request(self):
        self.send_notification.return_value = False

        response = self.client.post(self.url, self.payload)

        self.assertEqual(response.status_code, 200)
        self.assertIs(response.json()["ok"], True)
        self.assertEqual(ChatMessage.objects.count(), 1)

    def test_invalid_fields_return_field_errors_without_saving_or_notifying(self):
        for field, value in (
            ("email", "invalid-email"),
            ("subject", ""),
            ("subject", "x" * 161),
            ("message", "x" * 4001),
            ("privacy_consent", ""),
            ("company", "Automated submission"),
        ):
            with self.subTest(field=field, value_length=len(value)):
                cache.clear()
                response = self.client.post(self.url, {**self.payload, field: value})

                self.assertEqual(response.status_code, 400)
                payload = response.json()
                self.assertIs(payload["ok"], False)
                self.assertIn(field, payload["errors"])
                self.assertTrue(payload["errors"][field][0]["message"])
                self.assertFalse(ChatMessage.objects.exists())
                self.send_notification.assert_not_called()

    def test_repeated_submission_is_saved_and_notified_only_once(self):
        first = self.client.post(self.url, self.payload)
        repeated = self.client.post(self.url, self.payload)

        self.assertEqual(first.status_code, 200)
        self.assertIs(first.json()["ok"], True)
        self.assertEqual(repeated.status_code, 429)
        self.assertIs(repeated.json()["ok"], False)
        self.assertEqual(ChatMessage.objects.count(), 1)
        self.send_notification.assert_called_once()

    @override_settings(CONTACT_RATE_LIMIT_COUNT=2)
    def test_rate_limit_rejects_additional_distinct_submissions(self):
        for index in range(2):
            response = self.client.post(self.url, {
                **self.payload, "message": f"Nachricht {index}",
            })
            self.assertEqual(response.status_code, 200)

        response = self.client.post(self.url, {**self.payload, "message": "Weitere Nachricht"})

        self.assertEqual(response.status_code, 429)
        self.assertIs(response.json()["ok"], False)
        self.assertEqual(ChatMessage.objects.count(), 2)
        self.assertEqual(self.send_notification.call_count, 2)

    @override_settings(CONTACT_RATE_LIMIT_COUNT=2)
    def test_rate_limit_cannot_be_reset_by_the_sender(self):
        # New session, other browser, invented forwarded addresses: still one budget.
        for index in range(4):
            response = Client().post(self.url, {**self.payload, "message": f"Nachricht {index}"},
                                     HTTP_USER_AGENT=f"Beispiel-Browser {index}",
                                     HTTP_X_FORWARDED_FOR=f"198.51.100.{index}")
            self.assertEqual(response.status_code, 200 if index < 2 else 429)
        self.assertEqual(ChatMessage.objects.count(), 2)

    @override_settings(CONTACT_RATE_LIMIT_COUNT=1, TRUSTED_PROXY_CIDRS=["127.0.0.0/8"],
                       CLIENT_IP_HEADER="HTTP_FLY_CLIENT_IP")
    def test_visitors_behind_the_trusted_proxy_have_their_own_budget(self):
        first = self.client.post(self.url, self.payload, HTTP_FLY_CLIENT_IP="198.51.100.20")
        second = self.client.post(self.url, {**self.payload, "message": "Andere Nachricht"},
                                  HTTP_FLY_CLIENT_IP="198.51.100.21")
        again = self.client.post(self.url, {**self.payload, "message": "Dritte Nachricht"},
                                 HTTP_FLY_CLIENT_IP="198.51.100.20")
        self.assertEqual([first.status_code, second.status_code, again.status_code], [200, 200, 429])

    def test_csrf_protection_rejects_submission_without_token(self):
        client = Client(enforce_csrf_checks=True)
        response = client.post(self.url, self.payload)

        self.assertEqual(response.status_code, 403)
        self.assertFalse(ChatMessage.objects.exists())
        self.send_notification.assert_not_called()

    def test_home_cookie_allows_contact_submission_with_csrf_header(self):
        client = Client(enforce_csrf_checks=True)
        client.get(reverse("pages:home"))
        response = client.post(
            self.url,
            self.payload,
            HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value,
        )

        self.assertEqual(response.status_code, 200)
        self.assertIs(response.json()["ok"], True)
        message = ChatMessage.objects.get()
        self.assertEqual(message.contact_email, self.payload["email"])
        self.assertIsNotNone(message.privacy_consent_at)
        self.send_notification.assert_called_once()
