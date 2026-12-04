from datetime import date, time

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import Client, TestCase
from django.urls import reverse

from .models import CalendarAppointment
from .paths import safe_admin_path


class CalendarTests(TestCase):
    day = date(2028, 2, 3)

    def add(self, start, end):
        appointment = CalendarAppointment(date=self.day, start_time=time.fromisoformat(start), end_time=time.fromisoformat(end))
        appointment.full_clean()
        appointment.save()
        return appointment

    def test_public_data_is_only_last_end_plus_hour(self):
        self.add("10:40", "11:40")
        self.add("08:00", "09:00")
        response = self.client.get("/api/calendar-availability/?month=2028-02")
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response["Cache-Control"])
        payload = response.json()
        self.assertEqual(set(payload), {"month", "days"})
        self.assertEqual(payload["days"]["2028-02-03"], "12:40")
        self.assertEqual(payload["days"]["2028-02-04"], "09:00")
        self.assertIsNone(payload["days"]["2028-02-05"])
        self.assertEqual(len(payload["days"]), 29)
        for private in ("08:00", "11:40", "start_time", "end_time", "subject", '"id"'):
            self.assertNotContains(response, private)

    def test_end_of_day_and_overnight_buffer_never_wrap_to_morning(self):
        appointment = self.add("15:00", "16:00")
        for end in (time(16), time(23, 40)):
            appointment.end_time = end
            appointment.save()
            self.assertIsNone(self.client.get("/api/calendar-availability/?month=2028-02").json()["days"]["2028-02-03"])

    def test_seconds_are_rounded_up_so_buffer_is_never_shorter_than_hour(self):
        self.add("10:40", "11:40:30")
        self.assertEqual(self.client.get("/api/calendar-availability/?month=2028-02").json()["days"]["2028-02-03"], "12:41")

    def test_validation_requires_positive_duration_and_hour_gap(self):
        self.add("08:00", "09:00")
        for start, end in (("09:59", "11:00"), ("08:30", "09:30"), ("12:00", "12:00"), ("13:00", "12:00")):
            with self.subTest(start=start), self.assertRaises(ValidationError):
                self.add(start, end)
        self.add("10:00", "11:00")

    def test_api_rejects_invalid_months_and_writes(self):
        for month in ("", "2028-13", "2028-00", "9999-12", "2028-2", "2028-02&next=example"):
            self.assertEqual(self.client.get("/api/calendar-availability/", {"month": month}).status_code, 400)
        self.assertEqual(self.client.post("/api/calendar-availability/", {"month": "2028-02"}).status_code, 405)

    def test_repaired_admin_path_and_authenticated_crud(self):
        self.assertEqual(safe_admin_path("demo%g-admin/"), "demo-g-admin/")
        login = reverse("admin:login")
        self.assertEqual(self.client.get(login).status_code, 200)
        user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        csrf_client = Client(enforce_csrf_checks=True)
        csrf_client.get(login)
        token = csrf_client.cookies["csrftoken"].value
        response = csrf_client.post(login, {"username": user.username, "password": "Fictional-test-pass-42!", "csrfmiddlewaretoken": token})
        self.assertEqual(response.status_code, 302)
        self.assertContains(csrf_client.get(reverse("admin:index")), "Termine")
        add = reverse("admin:service_calendar_calendarappointment_add")
        self.assertEqual(csrf_client.post(add, {"date": "2028-02-03", "start_time": "08:00", "end_time": "09:00"}).status_code, 403)
        token = csrf_client.cookies["csrftoken"].value
        response = csrf_client.post(add, {"date": "2028-02-03", "start_time": "08:00", "end_time": "09:00", "csrfmiddlewaretoken": token})
        self.assertEqual(response.status_code, 302)
        appointment = CalendarAppointment.objects.get()
        change = reverse("admin:service_calendar_calendarappointment_change", args=[appointment.pk])
        response = csrf_client.post(change, {"date": "2028-02-03", "start_time": "10:40", "end_time": "11:40", "csrfmiddlewaretoken": token})
        self.assertEqual(response.status_code, 302)
        self.assertEqual(self.client.get("/api/calendar-availability/?month=2028-02").json()["days"]["2028-02-03"], "12:40")
        delete = reverse("admin:service_calendar_calendarappointment_delete", args=[appointment.pk])
        self.assertEqual(csrf_client.post(delete, {"post": "yes", "csrfmiddlewaretoken": token}).status_code, 302)
        self.assertFalse(CalendarAppointment.objects.exists())
        self.assertEqual(self.client.get("/api/calendar-availability/?month=2028-02").json()["days"]["2028-02-03"], "09:00")

    def test_management_requires_staff_permissions(self):
        add = reverse("admin:service_calendar_calendarappointment_add")
        self.assertEqual(self.client.get(add).status_code, 302)
        self.assertEqual(self.client.post(add, {"date": "2028-02-03"}).status_code, 302)
        user = get_user_model().objects.create_user("demo-visitor", "visitor@example.test", "Fictional-test-pass-42!")
        self.client.force_login(user)
        self.assertEqual(self.client.get(add).status_code, 302)
        user.is_staff = True
        user.save()
        self.assertEqual(self.client.get(add).status_code, 403)
        self.assertFalse(CalendarAppointment.objects.exists())
