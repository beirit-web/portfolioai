import json
from io import BytesIO
from unittest.mock import patch
from urllib.error import URLError

from django.test import SimpleTestCase, override_settings

from service_calendar.public import month_dates


@override_settings(LOGIN_REQUIRED=False, LANGUAGE_SERVICES_DEMO_URL="https://languages.example.com/")
class CalendarProxyTests(SimpleTestCase):
    path = "/api/calendar-availability/?month=2028-02"

    @patch("pages.calendar_proxy.build_opener")
    def test_only_aggregate_data_is_forwarded_without_visitor_credentials(self, opener):
        days = {day.isoformat(): "12:40" for day in month_dates("2028-02")}
        payload = {"month": "2028-02", "days": days, "appointments": [{"note": "private"}]}
        opener.return_value.open.return_value = BytesIO(json.dumps(payload).encode())
        response = self.client.get(self.path + "&next=https://other.example.com/", HTTP_COOKIE="private-session=ignored")
        self.assertEqual(response.json(), {"month": "2028-02", "days": days})
        self.assertIn("no-store", response["Cache-Control"])
        upstream = opener.return_value.open.call_args.args[0]
        self.assertEqual(upstream.full_url, "https://languages.example.com/api/calendar-availability/?month=2028-02")
        self.assertIsNone(upstream.get_header("Cookie"))

    @patch("pages.calendar_proxy.build_opener")
    def test_errors_fail_closed_and_invalid_inputs_do_not_fetch(self, opener):
        opener.return_value.open.side_effect = URLError("unavailable")
        self.assertEqual(self.client.get(self.path).status_code, 503)
        opener.reset_mock()
        self.assertEqual(self.client.get("/api/calendar-availability/?month=invalid").status_code, 400)
        self.assertEqual(self.client.post(self.path).status_code, 405)
        for destination in ("", "http://languages.example.com/", "https://user:pass@languages.example.com/", "https://languages.example.com/?key=example"):
            with self.settings(LANGUAGE_SERVICES_DEMO_URL=destination):
                self.assertEqual(self.client.get(self.path).status_code, 503)
        opener.assert_not_called()

    @patch("pages.calendar_proxy.build_opener")
    def test_malformed_or_oversized_data_is_never_displayed(self, opener):
        for raw in (b'{"month":"2028-02","days":{}}', b"x" * 16385, b"not json"):
            opener.return_value.open.return_value = BytesIO(raw)
            self.assertEqual(self.client.get(self.path).status_code, 503)
