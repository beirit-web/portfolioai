import io
import smtplib
import unittest
from contextlib import redirect_stdout
from types import SimpleNamespace
from unittest.mock import Mock, patch

from setup_fly_contact_mail import configure


class FlyContactMailTests(unittest.TestCase):
    def test_password_is_passed_unchanged_only_through_stdin(self):
        password = 'fake-#"\'\\$()`-ä-password'
        output = io.StringIO()
        phases = []
        with patch("setup_fly_contact_mail.smtplib.SMTP_SSL") as smtp, \
                patch("setup_fly_contact_mail.subprocess.run", return_value=SimpleNamespace(returncode=0)) as run, \
                redirect_stdout(output):
            smtp.return_value.__enter__.return_value.login.side_effect = (
                lambda *args: self.assertEqual(run.call_count, 0)
            )
            result = configure("/example/flyctl", "sender@example.com", "kontakt@example.com", password, phases.append)
        self.assertEqual(result, 0)
        smtp.return_value.__enter__.return_value.login.assert_called_once_with("sender@example.com", password)
        self.assertEqual(run.call_count, 2)
        command = run.call_args_list[0].args[0]
        self.assertIn("EMAIL_HOST_PASSWORD=-", command)
        self.assertIn("CONTACT_EMAIL=kontakt@example.com", command)
        self.assertIn("DEFAULT_FROM_EMAIL=sender@example.com", command)
        self.assertEqual(command[command.index("--app") + 1], "beirit-digital")
        self.assertEqual(run.call_args_list[0].kwargs["input"], password)
        self.assertNotIn(password, " ".join(command))
        self.assertNotIn(password, output.getvalue())
        self.assertNotIn("input", run.call_args_list[1].kwargs)
        self.assertIn("check_release --connect-mail", run.call_args_list[1].args[0][-1])
        self.assertEqual(phases, ["checking_credentials", "activating", "checking_fly"])

    def test_rejected_smtp_credentials_leave_fly_unchanged(self):
        output = io.StringIO()
        with patch("setup_fly_contact_mail.smtplib.SMTP_SSL") as smtp, \
                patch("setup_fly_contact_mail.subprocess.run") as run, redirect_stdout(output):
            smtp.return_value.__enter__.return_value.login.side_effect = smtplib.SMTPAuthenticationError(535, b"private-provider-response")
            result = configure("flyctl", "sender@example.com", "kontakt@example.com", "fake-password", Mock())
        self.assertEqual(result, 1)
        run.assert_not_called()
        self.assertNotIn("private-provider-response", output.getvalue())
        self.assertIn("SMTP 535", output.getvalue())
        self.assertIn("SMTP-Anmeldung abgelehnt", output.getvalue())

    def test_connection_failure_is_not_reported_as_bad_credentials(self):
        with patch("setup_fly_contact_mail.smtplib.SMTP_SSL", side_effect=TimeoutError("private-detail")), \
                patch("setup_fly_contact_mail.subprocess.run") as run, redirect_stdout(io.StringIO()) as output:
            result = configure("flyctl", "sender@example.com", "kontakt@example.com", "fake-password", Mock())
        self.assertEqual(result, 1)
        run.assert_not_called()
        self.assertIn("Zeitüberschreitung", output.getvalue())
        self.assertNotIn("SMTP-Anmeldung abgelehnt", output.getvalue())
        self.assertNotIn("private-detail", output.getvalue())

    def test_failed_activation_does_not_claim_success_or_check_connection(self):
        with patch("setup_fly_contact_mail.smtplib.SMTP_SSL"), \
                patch("setup_fly_contact_mail.subprocess.run", return_value=SimpleNamespace(returncode=1)) as run, \
                redirect_stdout(io.StringIO()) as output:
            result = configure("flyctl", "sender@example.com", "kontakt@example.com", "fake-password", Mock())
        self.assertEqual(result, 1)
        self.assertEqual(run.call_count, 1)
        self.assertNotIn("SMTP-Verbindung erfolgreich geprüft", output.getvalue())


if __name__ == "__main__":
    unittest.main()
