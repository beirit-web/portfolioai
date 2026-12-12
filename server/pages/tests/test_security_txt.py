from datetime import datetime, timedelta, timezone

from django.test import TestCase, override_settings


class SecurityTxtTests(TestCase):
    url = "/.well-known/security.txt"

    @override_settings(SECURITY_CONTACT_EMAIL="security@example.com", CONTACT_EMAIL="private@example.com")
    def test_publishes_only_the_configured_security_contact(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "text/plain; charset=utf-8")
        fields = dict(line.split(": ", 1) for line in response.content.decode().splitlines())
        self.assertEqual(fields["Contact"], "mailto:security@example.com")
        self.assertTrue(fields["Canonical"].endswith(self.url))
        self.assertNotIn("private@example.com", response.content.decode())
        expires = datetime.strptime(fields["Expires"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        now = datetime.now(timezone.utc)
        self.assertTrue(now + timedelta(days=170) < expires < now + timedelta(days=365))

    @override_settings(SECURITY_CONTACT_EMAIL="")
    def test_is_absent_without_a_contact(self):
        self.assertEqual(self.client.get(self.url).status_code, 404)
