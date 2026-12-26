import importlib
import json
from datetime import date, datetime, time
from unittest.mock import MagicMock, patch

from django.apps import apps
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core import mail
from django.db import connection
from django.test import Client, TestCase, override_settings
from django.utils import timezone
from django.urls import reverse

from .models import CalendarAppointment, CalendarClosedDay, CalendarRequest, Versuchszaehler
from .paths import safe_admin_path


class CalendarTests(TestCase):
    day = date(2028, 2, 3)

    def add(self, start, end):
        appointment = CalendarAppointment(date=self.day, start_time=time.fromisoformat(start), end_time=time.fromisoformat(end))
        appointment.full_clean()
        appointment.save()
        return appointment

    def free(self):
        return self.client.get("/api/calendar-availability/?month=2028-02").json()["days"][self.day.isoformat()]

    def test_public_data_is_only_the_free_times(self):
        # Saved out of order. The gaps are too short for an hour with its distance to the entries.
        self.add("10:40", "11:40")
        self.add("08:00", "09:00")
        response = self.client.get("/api/calendar-availability/", {"month": "2028-02"})
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response["Cache-Control"])
        # Compare the whole answer, so any additional field fails the test.
        february = [date(2028, 2, number) for number in range(1, 30)]
        days = {day.isoformat(): [["09:00", None]] if day.weekday() < 5 else [] for day in february}
        days[self.day.isoformat()] = [["12:40", None]]
        self.assertEqual(response.json(), {"month": "2028-02", "days": days})

    def test_closed_days_are_not_available_and_stay_private(self):
        CalendarClosedDay.objects.create(date=self.day, note="Privater Hinweis")
        response = self.client.get("/api/calendar-availability/", {"month": "2028-02"})
        days = response.json()["days"]
        self.assertEqual(days[self.day.isoformat()], [])
        self.assertEqual(days["2028-02-02"], [["09:00", None]])
        self.assertNotContains(response, "Privater Hinweis")

    def test_end_of_day_and_overnight_buffer_never_wrap_to_morning(self):
        appointment = self.add("15:00", "16:00")
        for end in (time(16), time(23, 40)):
            appointment.end_time = end
            appointment.save()
            self.assertEqual(self.free(), [["09:00", "14:00"]])

    def test_seconds_are_rounded_up_so_buffer_is_never_shorter_than_hour(self):
        self.add("11:40:30", "12:40:30")
        self.assertEqual(self.free(), [["09:00", "10:40"], ["13:41", None]])

    def test_times_before_and_between_entries_are_free_with_an_hour_distance(self):
        cases = (
            ([("16:00", "18:00")], [["09:00", "15:00"]]),
            ([("11:00", "12:00")], [["09:00", "10:00"], ["13:00", None]]),
            ([("10:59", "12:00")], [["13:00", None]]),  # less than an hour before the distance
            ([("14:00", "14:30"), ("09:30", "10:00")], [["11:00", "13:00"], ["15:30", None]]),
            ([("07:00", "07:30")], [["09:00", None]]),
            ([("00:30", "01:00"), ("18:00", "19:00")], [["09:00", None]]),
            ([("17:30", "18:30")], [["09:00", "16:30"]]),
            ([("08:00", "18:00")], []),
        )
        for entries, expected in cases:
            with self.subTest(entries=entries):
                CalendarAppointment.objects.all().delete()
                for start, end in entries:
                    self.add(start, end)
                self.assertEqual(self.free(), expected)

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
        self.assertContains(csrf_client.get(reverse("admin:index")), "Kalender-Belegungen")
        add = reverse("admin:service_calendar_calendarappointment_add")
        self.assertEqual(csrf_client.post(add, {"date": "2028-02-03", "start_time": "08:00", "end_time": "09:00"}).status_code, 403)
        token = csrf_client.cookies["csrftoken"].value
        response = csrf_client.post(add, {"date": "2028-02-03", "start_time": "08:00", "end_time": "09:00", "csrfmiddlewaretoken": token})
        self.assertEqual(response.status_code, 302)
        appointment = CalendarAppointment.objects.get()
        change = reverse("admin:service_calendar_calendarappointment_change", args=[appointment.pk])
        response = csrf_client.post(change, {"date": "2028-02-03", "start_time": "10:40", "end_time": "11:40", "csrfmiddlewaretoken": token})
        self.assertEqual(response.status_code, 302)
        self.assertEqual(self.client.get("/api/calendar-availability/?month=2028-02").json()["days"]["2028-02-03"], [["12:40", None]])
        delete = reverse("admin:service_calendar_calendarappointment_delete", args=[appointment.pk])
        self.assertEqual(csrf_client.post(delete, {"post": "yes", "csrfmiddlewaretoken": token}).status_code, 302)
        self.assertFalse(CalendarAppointment.objects.exists())
        self.assertEqual(self.client.get("/api/calendar-availability/?month=2028-02").json()["days"]["2028-02-03"], [["09:00", None]])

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


@patch("django.utils.timezone.localdate", lambda *args: date(2028, 1, 31))
class CalendarPageTests(TestCase):
    """The phone-friendly calendar page of the administration (fictional data)."""

    def setUp(self):
        self.user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(self.user)
        self.url = reverse("admin:service_calendar_calendarappointment_calendar")

    def post(self, **data):
        return self.client.post(self.url, data, follow=True)

    def test_menu_entry_opens_the_calendar_and_the_list_stays_reachable(self):
        changelist = reverse("admin:service_calendar_calendarappointment_changelist")
        self.assertRedirects(self.client.get(changelist), self.url)
        self.assertEqual(self.client.get(changelist + "?o=1.2").status_code, 200)
        page = self.client.get(self.url)
        self.assertContains(page, "Januar 2028")
        self.assertContains(page, changelist + "?o=1.2")
        self.assertContains(page, "Montag, 31.01.2028")

    def test_adding_shows_the_entry_and_what_visitors_see(self):
        response = self.post(action="add", date="2028-02-03", start_time="10:00", end_time="11:40")
        self.assertContains(response, "Gespeichert: Do, 03.02.2028, 10:00–11:40 Uhr. Öffentlich: frei ab 12:40 Uhr.")
        self.assertContains(response, "10:00–11:40 Uhr</strong>")
        self.assertContains(response, 'value="12:40"')
        self.assertEqual(self.client.get("/api/calendar-availability/?month=2028-02").json()["days"]["2028-02-03"], [["12:40", None]])

    def test_free_times_before_an_entry_are_shown_and_suggested(self):
        response = self.post(action="add", date="2028-02-03", start_time="14:00", end_time="15:00")
        self.assertContains(response, "Öffentlich: frei 09:00–13:00 und ab 16:00 Uhr.")
        self.assertContains(response, 'name="start_time" value="09:00"')
        response = self.post(action="add", date="2028-02-03", start_time="11:00", end_time="11:30")
        self.assertContains(response, "Öffentlich: frei 09:00–10:00 und ab 16:00 Uhr.")

    def test_too_close_or_reversed_times_are_explained_and_not_saved(self):
        self.post(action="add", date="2028-02-03", start_time="10:00", end_time="11:00")
        response = self.post(action="add", date="2028-02-03", start_time="11:30", end_time="12:00")
        self.assertContains(response, "Nicht gespeichert: Zwischen zwei Terminen muss mindestens eine Stunde Abstand liegen.")
        response = self.post(action="add", date="2028-02-03", start_time="15:00", end_time="14:00")
        self.assertContains(response, "Nicht gespeichert: Das Ende muss nach dem Beginn am selben Tag liegen.")
        self.assertEqual(CalendarAppointment.objects.count(), 1)

    def test_an_entry_that_could_not_be_saved_stays_in_the_form(self):
        data = {"action": "add", "date": "2028-02-03", "start_time": "14:00", "end_time": "10:00",
                "name": "Erika <Beispiel>", "topic": "Jobcenter", "address": "Musterstadt"}
        response = self.client.post(self.url, data)
        self.assertEqual(response.status_code, 200)  # No redirect: names stay out of addresses.
        for text in ("Nicht gespeichert", "Donnerstag, 03.02.2028", 'value="14:00"', 'value="10:00"',
                     'value="Erika &lt;Beispiel&gt;"', 'value="Jobcenter"', 'value="Musterstadt"'):
            self.assertContains(response, text)
        response = self.client.post(self.url, {**data, "start_time": ""})
        self.assertContains(response, "Bitte Beginn und Ende als Uhrzeit angeben.")
        self.assertContains(response, 'value="Jobcenter"')
        # Once saved, the form is empty again.
        response = self.post(**{**data, "end_time": "15:00"})
        self.assertContains(response, "Gespeichert: Do, 03.02.2028, 14:00–15:00 Uhr")
        self.assertNotContains(response, 'value="Jobcenter"')

    def test_sending_the_same_entry_twice_reports_it_as_saved(self):
        data = {"action": "add", "date": "2028-02-03", "start_time": "10:00", "end_time": "11:00", "name": "Erika Beispiel"}
        self.post(**data)
        response = self.post(**data)
        self.assertContains(response, "Bereits gespeichert: Do, 03.02.2028, 10:00–11:00 Uhr.")
        self.assertNotContains(response, "Nicht gespeichert")
        self.assertEqual(CalendarAppointment.objects.count(), 1)
        # Another person at the same time is a conflict, not a repetition.
        self.assertContains(self.post(**{**data, "name": "Max Mustermann"}), "Nicht gespeichert")

    def test_impossible_months_and_days_open_the_current_month(self):
        for query in ({"monat": "0001-01"}, {"monat": "9999-12"}, {"monat": "2028-13"}, {"monat": "abc"},
                      {"tag": "0001-01-01"}, {"tag": "9999-12-31"}, {"tag": "2028-02-31"}):
            with self.subTest(query=query):
                self.assertContains(self.client.get(self.url, query), "Januar 2028")
        for month in ("2000-01", "2100-12"):
            self.assertEqual(self.client.get(self.url, {"monat": month}).status_code, 200)

    def test_deleting_asks_first(self):
        entry = CalendarAppointment.objects.create(date=date(2028, 2, 3), start_time=time(10), end_time=time(11))
        day = self.client.get(self.url, {"monat": "2028-02", "tag": "2028-02-03"})
        self.assertNotContains(day, "wirklich löschen")
        confirm = self.client.get(self.url, {"monat": "2028-02", "tag": "2028-02-03", "loeschen": entry.pk})
        self.assertContains(confirm, "Diese Belegung wirklich löschen?")
        response = self.post(action="delete", date="2028-02-03", appointment=entry.pk)
        self.assertContains(response, "Gelöscht: Do, 03.02.2028, 10:00–11:00 Uhr. Öffentlich: frei ab 09:00 Uhr.")
        self.assertFalse(CalendarAppointment.objects.exists())

    def test_day_states_read_clearly(self):
        CalendarAppointment.objects.create(date=date(2028, 2, 3), start_time=time(9), end_time=time(16))
        full = self.client.get(self.url, {"monat": "2028-02", "tag": "2028-02-03"})
        self.assertContains(full, "Voll belegt – öffentlich keine Anfrage mehr möglich")
        self.assertContains(self.client.get(self.url, {"tag": "2028-02-05"}), "Wochenende – öffentlich geschlossen")
        self.assertContains(self.client.get(self.url, {"tag": "2028-01-20"}), "Vergangen")
        self.assertContains(full, "Ganzen Tag sperren")

    def test_whole_days_can_be_closed_and_opened_again(self):
        page = self.post(action="block", date="2028-02-03")
        self.assertContains(page, "Ganzer Tag gesperrt – öffentlich geschlossen")
        self.assertContains(page, "Sperre aufheben")
        self.assertContains(page, reverse("admin:service_calendar_calendarclosedday_changelist"))
        self.post(action="block", date="2028-02-03")
        self.assertEqual(CalendarClosedDay.objects.get().date, date(2028, 2, 3))
        self.assertContains(self.post(action="unblock", date="2028-02-03"), "Sperre aufgehoben")
        self.assertFalse(CalendarClosedDay.objects.exists())

    def test_old_booking_list_can_be_left_out_of_the_menu(self):
        from django.contrib.admin import AdminSite, ModelAdmin
        from .apps import hide_from_menu
        from .models import CalendarReply
        site = AdminSite()
        model_admin = ModelAdmin(CalendarReply, site)
        request = MagicMock(user=self.user)
        self.assertTrue(model_admin.has_module_permission(request))
        hide_from_menu(model_admin)
        self.assertFalse(model_admin.has_module_permission(request))
        hide_from_menu(None)

    def test_changes_need_the_matching_permissions(self):
        self.client.logout()
        self.assertEqual(self.client.get(self.url).status_code, 302)
        viewer = get_user_model().objects.create_user("demo-viewer", "viewer@example.test", "Fictional-test-pass-42!", is_staff=True)
        from django.contrib.auth.models import Permission
        viewer.user_permissions.add(Permission.objects.get(codename="view_calendarappointment"))
        self.client.force_login(viewer)
        page = self.client.get(self.url, {"tag": "2028-02-03"})
        self.assertEqual(page.status_code, 200)
        self.assertNotContains(page, "Eintragen")
        response = self.client.post(self.url, {"action": "add", "date": "2028-02-03", "start_time": "10:00", "end_time": "11:00"})
        self.assertEqual(response.status_code, 403)
        self.assertFalse(CalendarAppointment.objects.exists())
        self.assertNotContains(page, "Ganzen Tag sperren")
        self.assertNotContains(page, "Gesperrte Tage als Liste")
        CalendarClosedDay.objects.create(date=date(2028, 2, 4))
        for action, day in (("block", "2028-02-03"), ("unblock", "2028-02-04")):
            self.assertEqual(self.client.post(self.url, {"action": action, "date": day}).status_code, 403)
        self.assertEqual(CalendarClosedDay.objects.get().date, date(2028, 2, 4))


class CalendarRequestTakeoverTests(TestCase):
    """Offene Terminanfragen im Kalender, Übernahme als Belegung und antippbare Kontakte (fiktive Daten)."""

    def setUp(self):
        self.user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(self.user)
        self.url = reverse("admin:service_calendar_calendarappointment_calendar")
        self.anfrage = CalendarRequest.objects.create(
            date=date(2028, 2, 3), time=time(10, 0), name="Erika Beispiel", email="erika@example.test",
            phone="+49 (0)30 1234-567", format="phone", message="Begleitung zu einem Telefonat.",
            privacy_consent_at=timezone.now())
        CalendarRequest.objects.create(
            date=date(2028, 2, 3), time=time(14, 0), name="Max Erledigt", email="max@example.test",
            format="online", message="Schon beantwortet.", privacy_consent_at=timezone.now(), handled=True)

    def test_open_requests_are_marked_and_listed_with_tappable_contacts(self):
        page = self.client.get(self.url, {"monat": "2028-02", "tag": "2028-02-03"})
        self.assertContains(page, 'aria-label="Donnerstag, 03.02.2028, 1 offene Anfrage"')
        self.assertContains(page, "Anfrage ab 10:00 Uhr · Erika Beispiel")
        self.assertContains(page, 'href="tel:+49301234567"')
        self.assertContains(page, 'href="mailto:erika@example.test"')
        self.assertContains(page, f"anfrage={self.anfrage.pk}")
        self.assertContains(page, reverse("admin:service_calendar_calendarrequest_change", args=[self.anfrage.pk]))
        self.assertNotContains(page, "Max Erledigt")

    def test_taking_over_fills_the_form_without_the_name_in_the_address(self):
        page = self.client.get(self.url, {"anfrage": self.anfrage.pk})
        self.assertContains(page, "Donnerstag, 03.02.2028")
        self.assertContains(page, 'name="start_time" value="10:00"')
        self.assertContains(page, 'name="end_time" value="11:00"')
        self.assertContains(page, 'name="name" value="Erika Beispiel"')
        self.assertContains(page, 'name="topic" value="Telefonisch"')
        self.assertContains(page, "Ausgefüllt aus der Anfrage von Erika Beispiel")
        self.assertNotContains(page, "Als Belegung übernehmen")
        self.assertNotContains(page, "data-keep-end")
        response = self.client.post(self.url, {"action": "add", "date": "2028-02-03", "start_time": "10:00",
                                               "end_time": "11:00", "name": "Erika Beispiel", "topic": "Telefonisch"}, follow=True)
        self.assertContains(response, "Gespeichert: Do, 03.02.2028, 10:00–11:00 Uhr – Erika Beispiel.")
        self.anfrage.refresh_from_db()
        self.assertFalse(self.anfrage.handled)

    def test_late_requests_end_the_same_day_and_unknown_ones_are_ignored(self):
        self.anfrage.time = time(23, 30)
        self.anfrage.save()
        self.assertContains(self.client.get(self.url, {"anfrage": self.anfrage.pk}), 'name="end_time" value="23:59"')
        for wert in ("999999", "abc", ""):
            self.assertNotContains(self.client.get(self.url, {"anfrage": wert}), "Ausgefüllt aus der Anfrage")

    def test_without_the_right_to_see_requests_nothing_of_them_shows(self):
        from django.contrib.auth.models import Permission
        viewer = get_user_model().objects.create_user("demo-viewer", "viewer@example.test", "Fictional-test-pass-42!", is_staff=True)
        viewer.user_permissions.add(Permission.objects.get(codename="view_calendarappointment"))
        self.client.force_login(viewer)
        for query in ({"monat": "2028-02", "tag": "2028-02-03"}, {"anfrage": self.anfrage.pk}):
            page = self.client.get(self.url, query)
            self.assertEqual(page.status_code, 200)
            self.assertNotContains(page, "Erika Beispiel")
            self.assertNotContains(page, "offene Anfrage")

    def test_request_page_links_phone_mail_and_calendar(self):
        page = self.client.get(reverse("admin:service_calendar_calendarrequest_change", args=[self.anfrage.pk]))
        self.assertContains(page, '<a href="tel:+49301234567">+49 (0)30 1234-567</a>', html=True)
        self.assertContains(page, '<a href="mailto:erika@example.test">erika@example.test</a>', html=True)
        self.assertContains(page, f"{self.url}?monat=2028-02&amp;tag=2028-02-03&amp;anfrage={self.anfrage.pk}#tag")
        listing = self.client.get(reverse("admin:service_calendar_calendarrequest_changelist"))
        self.assertContains(listing, 'href="mailto:erika@example.test"')

    def test_phone_numbers_without_digits_stay_plain_text(self):
        from .kontakt import telefon_link, telefon_ziel
        self.assertEqual(telefon_ziel(" 030 / 12 34 "), "0301234")
        self.assertEqual(telefon_ziel("+49 151 0000"), "+491510000")
        self.assertEqual(telefon_ziel("+49 (0) 30 12"), "+493012")
        self.assertEqual(telefon_ziel("(030) 12"), "03012")
        self.assertEqual(telefon_ziel("abends"), "")
        self.assertEqual(telefon_link("abends"), "abends")
        self.assertEqual(telefon_link(""), "-")
        self.assertIn("&lt;b&gt;", telefon_link("<b>030 1</b>"))


class OldClosedDaysTests(TestCase):
    """The closed days of the service image's older list move into the calendar (fictional data)."""

    def copy(self):
        migration = importlib.import_module("service_calendar.migrations.0006_closed_days")
        migration.copy_old_closed_days(apps, MagicMock(connection=connection))

    def test_days_are_copied_once_each_and_the_old_list_stays(self):
        old = apps.get_model("pages", "UnavailableDay")
        for day, note in ((3, ""), (3, "Urlaub"), (4, "Fortbildung"), (5, "Alt")):
            old.objects.create(date=date(2028, 2, day), note=note)
        CalendarClosedDay.objects.create(date=date(2028, 2, 5), note="Neu")
        before = list(old.objects.order_by("pk").values())
        self.copy()
        self.assertEqual(list(CalendarClosedDay.objects.values_list("date", "note")), [
            (date(2028, 2, 3), "Urlaub"), (date(2028, 2, 4), "Fortbildung"), (date(2028, 2, 5), "Neu")])
        self.assertEqual(list(old.objects.order_by("pk").values()), before)

    def test_nothing_happens_without_the_old_table(self):
        with patch.object(connection.introspection, "table_names", return_value=[]):
            self.copy()
        self.assertFalse(CalendarClosedDay.objects.exists())

    def test_old_lists_are_outside_the_menu_but_stay_reachable(self):
        old = apps.get_model("pages", "UnavailableDay")
        self.assertEqual(old._meta.verbose_name_plural, "Alte Sperrtage (archiviert)")
        user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(user)
        for name in ("unavailableday", "chatmessage", "chatreply"):
            address = reverse(f"admin:pages_{name}_changelist")
            self.assertNotContains(self.client.get(reverse("admin:index")), address)
            self.assertEqual(self.client.get(address).status_code, 200)


# Fictional visitor; the clock is fixed to a Monday before the requested Thursday.
NOW = timezone.make_aware(datetime(2028, 1, 31, 10, 0))
VALID = {
    "date": "2028-02-03", "time": "12:40", "format": "phone", "name": "Erika Beispiel",
    "email": "erika@example.test", "phone": "+49 30 1234567", "privacy": True,
    "message": "Begleitung zu einem Telefonat mit der Krankenkasse.", "language": "ru", "website": "",
}


class CalendarDetailsTests(TestCase):
    """Name, topic and address: shown in the administration, never in public (fictional data)."""

    def setUp(self):
        self.user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(self.user)
        self.url = reverse("admin:service_calendar_calendarappointment_calendar")

    @patch("django.utils.timezone.localdate", lambda *args: date(2028, 1, 31))
    def test_details_are_saved_shown_in_the_admin_and_kept_out_of_the_public_answer(self):
        response = self.client.post(self.url, {
            "action": "add", "date": "2028-02-03", "start_time": "10:00", "end_time": "11:00",
            "name": "  Erika   Beispiel ", "topic": "Übersetzung Zeugnis", "address": "Musterweg 1, 12345 Beispielstadt",
        }, follow=True)
        entry = CalendarAppointment.objects.get()
        self.assertEqual((entry.name, entry.source, entry.external_id), ("Erika Beispiel", "admin", None))
        self.assertContains(response, "10:00–11:00 Uhr · Erika Beispiel</strong>")
        self.assertContains(response, "Übersetzung Zeugnis")
        self.assertContains(response, "Musterweg 1, 12345 Beispielstadt")
        public = self.client.get("/api/calendar-availability/?month=2028-02").content.decode()
        for text in ("Erika", "Zeugnis", "Musterweg"):
            self.assertNotIn(text, public)


SYNC_TOKEN = "fictional-sync-key-" + "x" * 40


@patch.dict("os.environ", {"CALENDAR_SYNC_TOKEN": SYNC_TOKEN})
class CalendarSyncTests(TestCase):
    """The owner's desktop calendar sends its marked appointments (fictional data)."""
    url = "/api/calendar-sync/"

    def send(self, events, since="2028-02-01", token=SYNC_TOKEN, **extra):
        body = json.dumps({"from": since, "events": events})
        return self.client.post(self.url, body, content_type="application/json",
                                HTTP_AUTHORIZATION=f"Bearer {token}", **extra)

    @staticmethod
    def event(uid, day="2028-02-03", start="10:00", end="11:00", **details):
        return {"id": uid, "date": day, "start": start, "end": end,
                "name": details.get("name", "Max Muster"), "topic": details.get("topic", "Beratung"),
                "address": details.get("address", "Beispielstraße 5")}

    def test_without_a_configured_key_the_address_does_not_exist(self):
        with patch.dict("os.environ", {"CALENDAR_SYNC_TOKEN": ""}):
            self.assertEqual(self.send([]).status_code, 404)
        with patch.dict("os.environ", {"CALENDAR_SYNC_TOKEN": "too-short"}):
            self.assertEqual(self.send([], token="too-short").status_code, 404)

    def test_wrong_or_missing_key_and_wrong_methods_are_refused(self):
        self.assertEqual(self.send([self.event("a1")], token="wrong").status_code, 401)
        self.assertEqual(self.client.post(self.url, "{}", content_type="application/json").status_code, 401)
        self.assertEqual(self.client.get(self.url, HTTP_AUTHORIZATION=f"Bearer {SYNC_TOKEN}").status_code, 405)
        self.assertFalse(CalendarAppointment.objects.exists())

    def test_bad_bodies_are_refused(self):
        auth = {"HTTP_AUTHORIZATION": f"Bearer {SYNC_TOKEN}"}
        for body in ("nope", "[]", '{"from": "x", "events": []}', '{"from": "2028-02-01", "events": {}}'):
            with self.subTest(body=body):
                self.assertEqual(self.client.post(self.url, body, content_type="application/json", **auth).status_code, 400)
        self.assertEqual(self.client.post(self.url, {"from": "2028-02-01"}, **auth).status_code, 400)
        self.assertEqual(self.send([{"id": "bad id!", "date": "2028-02-03"}]).status_code, 400)
        self.assertEqual(self.send([self.event(f"e{n}") for n in range(501)]).status_code, 400)

    def test_events_are_added_updated_and_removed_and_the_public_sees_only_times(self):
        response = self.send([self.event("a1"), self.event("b2", day="2028-02-04", start="14:00", end="15:30")])
        self.assertEqual(response.json(), {"ok": True, "saved": 2, "removed": 0, "errors": {}})
        first = CalendarAppointment.objects.get(external_id="a1")
        self.assertEqual((first.name, first.topic, first.address, first.source),
                         ("Max Muster", "Beratung", "Beispielstraße 5", "desktop"))
        public = self.client.get("/api/calendar-availability/?month=2028-02")
        self.assertEqual(public.json()["days"]["2028-02-03"], [["12:00", None]])
        self.assertNotIn("Muster", public.content.decode())
        # Moved and renamed, and b2 no longer marked for the web.
        response = self.send([self.event("a1", start="12:00", end="13:00", name="Erika Beispiel")])
        self.assertEqual(response.json(), {"ok": True, "saved": 1, "removed": 1, "errors": {}})
        entry = CalendarAppointment.objects.get()
        self.assertEqual((entry.pk, entry.start_time, entry.name), (first.pk, time(12), "Erika Beispiel"))

    def test_admin_entries_and_older_days_stay_untouched(self):
        own = CalendarAppointment.objects.create(date=date(2028, 2, 3), start_time=time(8), end_time=time(9), name="Verwaltung")
        old = CalendarAppointment.objects.create(date=date(2028, 1, 20), start_time=time(8), end_time=time(9),
                                                 source="desktop", external_id="old1")
        response = self.send([self.event("a1", start="09:30", end="10:30"), self.event("b2", start="14:00", end="15:00")])
        self.assertEqual(response.json()["saved"], 1)
        self.assertEqual(response.json()["errors"], {"a1": "Zwischen zwei Terminen muss mindestens eine Stunde Abstand liegen."})
        self.send([])
        self.assertEqual(set(CalendarAppointment.objects.values_list("pk", flat=True)), {own.pk, old.pk})

    def test_an_admin_entry_cannot_be_taken_over_by_its_id(self):
        CalendarAppointment.objects.create(date=date(2028, 2, 3), start_time=time(8), end_time=time(9), external_id="a1")
        response = self.send([self.event("a1", start="14:00", end="15:00")])
        self.assertEqual(response.json()["errors"], {"a1": "Dieser Eintrag gehört der Verwaltung."})
        self.assertEqual(CalendarAppointment.objects.get().start_time, time(8))

    def test_swapping_two_times_in_one_round_works(self):
        self.send([self.event("a1", start="09:00", end="10:00"), self.event("b2", start="11:00", end="12:00")])
        response = self.send([self.event("a1", start="11:00", end="12:00"), self.event("b2", start="13:00", end="14:00")])
        self.assertEqual(response.json()["errors"], {})
        self.assertEqual(dict(CalendarAppointment.objects.values_list("external_id", "start_time")),
                         {"a1": time(11), "b2": time(13)})

    def test_an_invalid_event_keeps_its_last_saved_state(self):
        self.send([self.event("a1")])
        response = self.send([{**self.event("a1"), "start": "nachmittags"}])
        self.assertEqual(response.json()["errors"], {"a1": "Datum oder Uhrzeit ungültig."})
        self.assertEqual(CalendarAppointment.objects.get().start_time, time(10))

    def test_desktop_entries_are_read_only_in_the_admin(self):
        self.send([self.event("a1")])
        entry = CalendarAppointment.objects.get()
        user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(user)
        url = reverse("admin:service_calendar_calendarappointment_calendar")
        with patch("django.utils.timezone.localdate", lambda *args: date(2028, 1, 31)):
            page = self.client.get(url, {"monat": "2028-02", "tag": "2028-02-03"})
            self.assertContains(page, "Aus dem Desktop-Kalender")
            self.assertNotContains(page, "loeschen=")
            response = self.client.post(url, {"action": "delete", "date": "2028-02-03", "appointment": entry.pk}, follow=True)
        self.assertContains(response, "Dieser Termin kommt aus dem Desktop-Kalender.")
        change = reverse("admin:service_calendar_calendarappointment_change", args=[entry.pk])
        self.client.post(change, {"date": "2028-02-03", "start_time": "15:00", "end_time": "16:00"})
        self.assertEqual(CalendarAppointment.objects.get().start_time, time(10))


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend", DEFAULT_FROM_EMAIL="service@example.test")
class LegacyContactReplyTests(TestCase):
    """The service image's older "Kontaktanfragen" get the styled e-mail reply (fictional data)."""

    def setUp(self):
        from django.apps import apps
        self.Message = apps.get_model("pages", "ChatMessage")
        self.Answer = apps.get_model("pages", "ChatReply")
        self.user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(self.user)
        customer = get_user_model().objects.create_user("demo-kunde", "kunde@example.test", "Fictional-test-pass-42!",
                                                         first_name="Erika", last_name="Beispiel")
        self.message = self.Message.objects.create(user=customer, lang="ru", client_hash="hash-1",
                                                   text="Нужен перевод <документа>.")
        self.url = reverse("admin:pages_chatmessage_reply", args=[self.message.pk])

    def write(self, action, body="Здравствуйте, перевод возможен."):
        data = {"subject": "Ответ на Ваше сообщение", "body": body, "action": action}
        if action == "send":
            data["preview_token"] = self.client.post(self.url, {**data, "action": "preview"}).context["preview_token"]
        return self.client.post(self.url, data)

    def test_list_and_message_show_the_button(self):
        button = f'href="{self.url}">Per E-Mail antworten</a>'
        self.assertContains(self.client.get(reverse("admin:pages_chatmessage_changelist")), button, html=False)
        self.assertContains(self.client.get(reverse("admin:pages_chatmessage_change", args=[self.message.pk])), button)

    def test_preview_shows_the_branded_russian_mail_without_sending(self):
        response = self.write("preview")
        self.assertContains(response, "Здравствуйте, Erika Beispiel!")
        self.assertContains(response, "Устный перевод и языковое сопровождение")
        self.assertContains(response, "Нужен перевод")
        self.assertNotContains(response, "<документа>")
        self.assertEqual(mail.outbox, [])

    def test_send_mails_once_records_the_answer_in_the_mailbox_and_marks_it_handled(self):
        response = self.write("send")
        self.assertEqual(response.status_code, 302)
        self.assertEqual([item.subject for item in mail.outbox], ["Ответ на Ваше сообщение"])
        self.assertEqual(mail.outbox[0].to, ["kunde@example.test"])
        answer = self.Answer.objects.get()
        self.assertEqual((answer.client_hash, answer.text, answer.delivered), ("hash-1", "Здравствуйте, перевод возможен.", False))
        self.message.refresh_from_db()
        self.assertTrue(self.message.handled)
        self.assertContains(self.client.get(self.url), "Bereits gesendet")

    def test_without_an_address_there_is_no_button_and_staff_rights_are_needed(self):
        guest = self.Message.objects.create(client_hash="hash-2", text="Hallo")
        self.assertContains(self.client.get(reverse("admin:pages_chatmessage_change", args=[guest.pk])), "–")
        self.client.logout()
        self.assertEqual(self.client.get(self.url).status_code, 302)
        self.assertEqual(self.Answer.objects.count(), 0)


@patch("django.utils.timezone.localtime", lambda *args: NOW)
@patch("django.utils.timezone.now", lambda: NOW)
class CalendarRequestTests(TestCase):
    def setUp(self):
        Versuchszaehler.objects.all().delete()
        CalendarAppointment.objects.create(date=date(2028, 2, 3), start_time=time(10, 40), end_time=time(11, 40))

    def send(self, data=None, origin="http://testserver", **changes):
        body = json.dumps({**VALID, **changes} if data is None else data)
        return self.client.post("/api/calendar-request/", body, content_type="application/json", HTTP_ORIGIN=origin)

    def test_valid_request_is_stored_once_with_consent_time(self):
        self.assertEqual(self.send().status_code, 201)
        entry = CalendarRequest.objects.get()
        self.assertEqual((entry.date, entry.time, entry.format, entry.language), (date(2028, 2, 3), time(12, 40), "phone", "ru"))
        self.assertEqual(entry.privacy_consent_at, NOW)
        self.assertFalse(entry.handled)
        # A double click within minutes is not stored twice.
        self.assertEqual(self.send().status_code, 201)
        self.assertEqual(CalendarRequest.objects.count(), 1)

    def test_only_available_days_and_times_are_accepted(self):
        for changes, field in (
            ({"time": "12:00"}, "time"),            # before the first free time
            ({"time": "17:00"}, "time"),            # after the demo window
            ({"date": "2028-02-05"}, "date"),       # Saturday
            ({"date": "2028-01-28"}, "date"),       # in the past
            ({"date": "2028-12-01"}, "date"),       # beyond the booking horizon
            ({"date": "2028-1-3"}, "date"),
            ({"date": "2028-01-31", "time": "09:30"}, "time"),  # today, already over
        ):
            with self.subTest(changes=changes):
                Versuchszaehler.objects.all().delete()  # Each case on its own, below the rate limit.
                response = self.send(**changes)
                self.assertEqual(response.status_code, 400)
                self.assertIn(field, response.json()["errors"])
        self.assertFalse(CalendarRequest.objects.exists())

    def test_times_before_an_entry_can_be_requested_up_to_its_distance(self):
        CalendarAppointment.objects.all().delete()
        CalendarAppointment.objects.create(date=date(2028, 2, 3), start_time=time(14), end_time=time(15))
        for wish, status in (("08:59", 400), ("09:00", 201), ("12:00", 201), ("12:01", 400), ("14:30", 400), ("15:59", 400), ("16:00", 201)):
            with self.subTest(wish=wish):
                Versuchszaehler.objects.all().delete()
                self.assertEqual(self.send(time=wish).status_code, status)

    def test_days_marked_unavailable_cannot_be_requested(self):
        CalendarClosedDay.objects.create(date=date(2028, 2, 3))
        response = self.send()
        self.assertEqual(response.status_code, 400)
        self.assertIn("date", response.json()["errors"])
        self.assertFalse(CalendarRequest.objects.exists())

    def test_fields_and_consent_are_validated(self):
        response = self.send(name="E", email="no-address", phone="call me", format="fax", message="kurz", privacy="yes")
        self.assertEqual(set(response.json()["errors"]), {"name", "email", "phone", "format", "message", "privacy"})
        self.assertFalse(CalendarRequest.objects.exists())

    def test_other_origins_formats_and_methods_are_rejected(self):
        self.assertEqual(self.send(origin="https://other.example.com").status_code, 403)
        self.assertEqual(self.client.post("/api/calendar-request/", json.dumps(VALID), content_type="application/json").status_code, 403)
        self.assertEqual(self.client.post("/api/calendar-request/", VALID, HTTP_ORIGIN="http://testserver").status_code, 400)
        self.assertEqual(self.send(data=["list"]).status_code, 400)
        self.assertEqual(self.send(message="x" * 9000).status_code, 400)
        self.assertEqual(self.client.get("/api/calendar-request/").status_code, 405)
        self.assertFalse(CalendarRequest.objects.exists())

    def test_bots_and_repeated_senders_are_held_back(self):
        self.assertEqual(self.send(website="https://spam.example.com").status_code, 201)
        self.assertFalse(CalendarRequest.objects.exists())
        for _ in range(4):
            self.send(email="erika@example.test", name="")
        self.assertEqual(self.send().status_code, 429)
        self.assertFalse(CalendarRequest.objects.exists())

    def test_owner_is_notified_only_when_mail_is_configured(self):
        self.send()
        self.assertEqual(len(mail.outbox), 0)
        CalendarRequest.objects.all().delete()
        with override_settings(EMAIL_HOST="smtp.example.test", CONTACT_EMAIL="owner@example.test",
                               EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"):
            self.assertEqual(self.send().status_code, 201)
        self.assertEqual(len(mail.outbox), 2)  # The second one is the visitor's confirmation.
        self.assertEqual(mail.outbox[0].to, ["owner@example.test"])
        self.assertEqual(mail.outbox[0].reply_to, ["erika@example.test"])
        self.assertIn("Do, 03.02.2028, ab 12:40 Uhr", mail.outbox[0].body)
        html = mail.outbox[0].alternatives[0].content
        reply = reverse("admin:service_calendar_calendarrequest_reply", args=[CalendarRequest.objects.get().pk])
        self.assertIn("Do, 03.02.2028, ab 12:40 Uhr", html)
        self.assertIn(f'href="http://testserver{reply}"', html)
        self.assertIn(reply, mail.outbox[0].body)

    @override_settings(EMAIL_HOST="smtp.example.test", CONTACT_EMAIL="owner@example.test",
                       EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_owner_mail_escapes_visitor_text_and_survives_a_styling_failure(self):
        self.send(message="<script>alert(1)</script> Beispieltext")
        self.assertNotIn("<script>", mail.outbox[0].alternatives[0].content)
        self.assertIn("&lt;script&gt;", mail.outbox[0].alternatives[0].content)
        CalendarRequest.objects.all().delete()
        with patch("service_calendar.views.render_to_string", side_effect=RuntimeError("private-content")), \
                self.assertLogs("service_calendar.views", level="WARNING") as logs:
            self.assertEqual(self.send().status_code, 201)
        self.assertEqual(mail.outbox[2].alternatives, [])
        self.assertIn("Erika Beispiel", mail.outbox[2].body)
        self.assertNotIn("private-content", " ".join(logs.output))

    @override_settings(EMAIL_HOST="smtp.example.test", CONTACT_EMAIL="owner@example.test",
                       EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_visitor_gets_a_confirmation_without_the_text_of_the_request(self):
        for language, subject, closing in (("de", "Eingangsbestätigung: Ihre Terminanfrage für Do, 03.02.2028", "Eugen"),
                                           ("ru", "Ваша заявка получена: чт, 03.02.2028", "Евгений")):
            with self.subTest(language=language):
                CalendarRequest.objects.all().delete()
                mail.outbox.clear()
                response = self.send(language=language, name="Werbung https://spam.example.com")
                self.assertEqual(response.json(), {"ok": True, "confirmed": True})
                sent = mail.outbox[1]
                self.assertEqual((sent.to, sent.reply_to, sent.subject), (["erika@example.test"], ["owner@example.test"], subject))
                self.assertEqual(sent.extra_headers["Auto-Submitted"], "auto-replied")
                for content in (sent.body, sent.alternatives[0][0]):
                    self.assertIn("12:40", content)
                    self.assertIn(closing, content)
                    # The address is not verified: no visitor text may travel to it.
                    self.assertNotIn("spam.example.com", content)
                    self.assertNotIn("Krankenkasse", content)
        # A double click sends nothing again.
        self.assertEqual(self.send().json()["confirmed"], False)
        self.assertEqual(len(mail.outbox), 2)

    @override_settings(EMAIL_HOST="smtp.example.test", CONTACT_EMAIL="owner@example.test",
                       EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_one_address_gets_only_a_few_confirmations_a_day(self):
        answers = []
        for day in ("2028-02-01", "2028-02-02", "2028-02-03", "2028-02-04"):
            Versuchszaehler.objects.all().delete()
            answers.append(self.send(date=day).json()["confirmed"])
        self.assertEqual(answers, [True, True, True, False])
        self.assertEqual(CalendarRequest.objects.count(), 4)
        self.assertEqual([item.to[0] for item in mail.outbox].count("owner@example.test"), 4)

    def test_requests_are_read_only_in_the_admin(self):
        self.send()
        user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(user)
        self.assertContains(self.client.get(reverse("admin:service_calendar_calendarrequest_changelist")), "Erika Beispiel")
        self.assertEqual(self.client.get(reverse("admin:service_calendar_calendarrequest_add")).status_code, 403)

    def test_phone_list_shows_the_matter_and_needs_no_save_button(self):
        self.send(message="Begleitung zum Bürgeramt wegen der Anmeldung der neuen Wohnung in Helmstedt, "
                          "dazu ein kurzes Gespräch mit der Vermieterin.")
        user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(user)
        page = self.client.get(reverse("admin:service_calendar_calendarrequest_changelist"))
        self.assertContains(page, "<h1>Terminanfragen</h1>", html=True)
        self.assertContains(page, "Begleitung zum Bürgeramt wegen der Anmeldung der neuen Wohnung in Helmstedt, dazu ein …")
        # Erledigt wird eine Anfrage beim Antworten oder in der Anfrage selbst, nicht über die Liste.
        self.assertNotContains(page, 'name="form-0-handled"')
        self.assertNotContains(page, 'name="_save"')

    def test_dates_and_times_use_the_device_picker(self):
        user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(user)
        closed = self.client.get(reverse("admin:service_calendar_calendarclosedday_add"))
        self.assertContains(closed, 'type="date" name="date"')
        entry = self.client.get(reverse("admin:service_calendar_calendarappointment_add"))
        self.assertContains(entry, 'type="time" name="start_time"')
        self.assertContains(entry, 'type="time" name="end_time"')
        self.assertContains(entry, 'name="_save"', count=1)


class OverviewTests(TestCase):
    """The start page of the administration shows what needs attention."""

    def request(self, day, handled=False, name="Erika Beispiel"):
        return CalendarRequest.objects.create(
            date=day, time=time(10, 0), name=name, email="erika@example.test", format="phone",
            message="Begleitung zu einem Telefonat.", privacy_consent_at=timezone.now(), handled=handled)

    def test_cards_count_open_requests_and_show_the_next_occupied_time(self):
        from .templatetags.service_overview import overview_cards
        today = date(2028, 2, 1)
        self.request(date(2028, 2, 4))
        self.request(date(2028, 2, 3), name="Max Muster")
        self.request(date(2028, 2, 2), handled=True)
        CalendarAppointment.objects.create(date=date(2028, 1, 31), start_time=time(9), end_time=time(10))
        CalendarAppointment.objects.create(date=date(2028, 2, 7), start_time=time(13), end_time=time(14))
        CalendarAppointment.objects.create(date=date(2028, 2, 2), start_time=time(9), end_time=time(10, 30))
        requests, appointments, _closed = overview_cards(today)
        self.assertEqual(requests["value"], "2")
        self.assertTrue(requests["attention"])
        self.assertEqual(requests["detail"], "Frühester Wunschtag: Do, 03.02.2028, ab 10:00 Uhr")
        self.assertTrue(requests["actions"][0][1].endswith("?handled__exact=0"))
        self.assertEqual(appointments["value"], "Mi, 02.02.2028")
        self.assertEqual(appointments["detail"], "09:00–10:30 Uhr · 2 geplant")

    def test_quiet_day_reads_calmly(self):
        from .templatetags.service_overview import overview_cards
        requests, appointments, _closed = overview_cards(date(2028, 2, 1))
        self.assertEqual(requests["value"], "0")
        self.assertFalse(requests["attention"])
        self.assertEqual(requests["detail"], "Alle Anfragen sind erledigt.")
        self.assertEqual(appointments["value"], "Keine")

    def test_closed_days_card_counts_from_today(self):
        from .templatetags.service_overview import overview_cards
        for day in (date(2028, 1, 31), date(2028, 2, 5), date(2028, 2, 8)):
            CalendarClosedDay.objects.create(date=day)
        card = overview_cards(date(2028, 2, 1))[2]
        self.assertEqual((card["title"], card["value"]), ("Gesperrte Tage", "2"))
        self.assertEqual(card["detail"], "Nächster: Sa, 05.02.2028")
        self.assertEqual(card["actions"][0][1], reverse("admin:service_calendar_calendarclosedday_changelist"))

    def test_start_page_tags_render_escaped_links(self):
        from django.template import Context, Template
        self.request(date(2028, 2, 4), name="<b>Erika</b>")
        html = Template("{% load service_overview %}{% service_overview %}{% service_quicklinks %}").render(Context())
        self.assertIn("Auf einen Blick", html)
        self.assertIn('aria-label="1 offen"', html)
        # Am Handy stehen Passwort und Website im Schnellzugriff statt in der Kopfzeile.
        self.assertIn(f'<a href="{reverse("admin:password_change")}">Passwort ändern</a>', html)
        self.assertIn('<a href="/">Website</a>', html)
        self.assertIn(reverse("admin:service_calendar_calendarrequest_changelist") + "?handled__exact=0", html)
        self.assertNotIn("<b>Erika</b>", html)

    def test_old_lists_are_folded_away_in_the_archive(self):
        from django.template import Context, Template
        Message = apps.get_model("pages", "ChatMessage")
        Message.objects.create(contact_email="kunde@example.test", client_hash="a", text="Beispiel")
        Message.objects.create(contact_email="kunde@example.test", client_hash="b", text="Beispiel", handled=True)
        template = Template("{% load service_overview %}{% service_overview %}")
        owner = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        html = template.render(Context({"user": owner}))
        self.assertIn("<summary>Archiv · Offene Kontaktanfragen: 1</summary>", html)
        self.assertIn(f'<a href="{reverse("admin:pages_chatmessage_changelist")}">Kontaktanfragen (2)</a>', html)
        self.assertIn("Alte Sperrtage (archiviert) (0)", html)
        self.assertIn("Kontaktantworten (0)", html)
        Message.objects.update(handled=True)
        self.assertIn("<summary>Archiv</summary>", template.render(Context({"user": owner})))
        # Without the permission for a list, nothing about it is shown.
        helper = get_user_model().objects.create_user("demo-helper", "helper@example.test", "Fictional-test-pass-42!", is_staff=True)
        self.assertNotIn("Archiv", template.render(Context({"user": helper})))

    def test_start_page_is_called_overview(self):
        from django.contrib import admin
        self.assertEqual(admin.site.index_title, "Übersicht")


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
                   DEFAULT_FROM_EMAIL="kontakt@example.test", CONTACT_EMAIL="owner@example.test")
class ReplyTests(TestCase):
    """The owner answers a request from the admin: preview first, then a branded mail."""

    def setUp(self):
        self.entry = CalendarRequest.objects.create(
            date=date(2028, 2, 4), time=time(10, 0), name="Анна Пример", email="anna@example.test", format="online",
            language="ru", message="Нужна помощь при звонке.", privacy_consent_at=timezone.now())
        self.user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(self.user)
        self.url = reverse("admin:service_calendar_calendarrequest_reply", args=[self.entry.pk])

    def post(self, action, body="19 декабря мне подходит.", subject="Ваша заявка", token=None):
        data = {"subject": subject, "body": body, "action": action}
        if token is not None:
            data["preview_token"] = token
        return self.client.post(self.url, data)

    def test_preview_shows_the_branded_mail_without_sending(self):
        response = self.post("preview")
        self.assertContains(response, "Здравствуйте, Анна Пример!")
        self.assertContains(response, "Евгений")
        self.assertContains(response, "Jetzt an anna@example.test senden")
        self.assertEqual(len(mail.outbox), 0)
        self.assertFalse(self.entry.replies.exists())

    @override_settings(CONTENT_SECURITY_POLICY="default-src 'self'; style-src 'self'; style-src-attr 'none'",
                       CONTENT_SECURITY_POLICY_ENFORCE=True)
    def test_only_the_preview_allows_the_style_attributes_of_the_mail(self):
        page = self.client.get(self.url)
        self.assertNotIn("Content-Security-Policy", page.headers)  # Die Seite selbst behält die allgemeine Richtlinie.
        self.assertNotContains(page, "<style")
        response = self.post("preview")
        self.assertEqual(response.headers["Content-Security-Policy"],
                         "default-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'")
        self.assertNotContains(response, "<style")
        # Der Hintergrund der Vorschau kommt aus der Marke.
        self.assertContains(response, 'class="email-preview" style="background: #f4f6f3"')
        self.assertEqual(len(mail.outbox), 0)

    def test_admin_pages_bring_their_styles_as_files(self):
        calendar = self.client.get(reverse("admin:service_calendar_calendarappointment_calendar"))
        self.assertContains(calendar, "css/admin-calendar.css")
        self.assertNotContains(calendar, "<style")
        self.assertContains(self.client.get(self.url), "css/admin-reply.css")

    def test_send_needs_the_preview_of_the_same_text(self):
        from .reply_mail import preview_token
        self.post("send", token=preview_token("Ваша заявка", "anderer Text"))
        self.assertEqual(len(mail.outbox), 0)
        response = self.post("send", token=preview_token("Ваша заявка", "19 декабря мне подходит."))
        self.assertRedirects(response, reverse("admin:service_calendar_calendarrequest_change", args=[self.entry.pk]),
                             fetch_redirect_response=False)
        self.assertEqual(len(mail.outbox), 1)
        sent = mail.outbox[0]
        self.assertEqual((sent.to, sent.reply_to, sent.subject), (["anna@example.test"], ["owner@example.test"], "Ваша заявка"))
        self.assertIn("Здравствуйте, Анна Пример!", sent.body)
        self.assertIn("Нужна помощь при звонке.", sent.body)
        html = sent.alternatives[0][0]
        self.assertIn("19 декабря мне подходит.", html)
        self.entry.refresh_from_db()
        self.assertTrue(self.entry.handled)
        reply = self.entry.replies.get()
        self.assertEqual((reply.subject, reply.sent_by), ("Ваша заявка", self.user))

    def test_text_is_escaped_in_the_mail(self):
        from .reply_mail import preview_token
        body = "<script>alert(1)</script>"
        self.post("send", body=body, token=preview_token("Ваша заявка", body))
        html = mail.outbox[0].alternatives[0][0]
        self.assertNotIn("<script>", html)
        self.assertIn("&lt;script&gt;", html)

    def test_nothing_is_recorded_when_mail_is_not_configured(self):
        from .reply_mail import preview_token
        with override_settings(EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend", EMAIL_HOST=""):
            response = self.post("send", token=preview_token("Ваша заявка", "19 декабря мне подходит."))
        self.assertContains(response, "konnte nicht gesendet werden")
        self.assertFalse(self.entry.replies.exists())
        self.entry.refresh_from_db()
        self.assertFalse(self.entry.handled)

    def test_only_staff_can_reply(self):
        self.client.logout()
        self.assertEqual(self.client.get(self.url).status_code, 302)
        self.assertEqual(len(mail.outbox), 0)


class LoginActivityTests(TestCase):
    """The first admin login after a break must not be logged out again (fictional data)."""

    def test_a_login_resets_the_activity_time_of_the_service_backend(self):
        import sys
        from types import ModuleType
        backend = ModuleType("pages.auth_session")
        backend.initialize_authenticated_session = MagicMock()
        user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        with patch.dict(sys.modules, {"pages": ModuleType("pages"), "pages.auth_session": backend}), \
                patch("service_calendar.login_activity.apps.is_installed", lambda name: name == "pages"):
            response = self.client.post(reverse("admin:login"), {
                "username": "demo-admin", "password": "Fictional-test-pass-42!", "next": reverse("admin:index")})
        self.assertEqual(response.status_code, 302)
        backend.initialize_authenticated_session.assert_called_once()
        args, kwargs = backend.initialize_authenticated_session.call_args
        self.assertEqual(args[1], user)
        self.assertIs(kwargs.get("reset_activity"), True)

    def test_without_the_service_backend_a_login_still_works(self):
        get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.assertTrue(self.client.login(username="demo-admin", password="Fictional-test-pass-42!"))
        self.assertEqual(self.client.get(reverse("admin:index")).status_code, 200)


class AnmeldesperreTests(TestCase):
    """Zu viele falsche Passwörter sperren den Absender für 15 Minuten (erfundene Daten)."""

    PASSWORT = "Fictional-test-pass-42!"

    def setUp(self):
        get_user_model().objects.create_superuser("demo-admin", "admin@example.test", self.PASSWORT)

    def anmelden(self, passwort, name="demo-admin", client=None, **meta):
        response = (client or self.client).post(reverse("admin:login"), {
            "username": name, "password": passwort, "next": reverse("admin:index")}, **meta)
        return response.status_code == 302

    def test_counter_keys_cannot_be_recomputed_without_the_secret_key(self):
        import hashlib
        from django.test import override_settings
        from .begrenzung import schluessel
        teile = ("terminanfrage", "198.51.100.7")
        ohne_geheimnis = hashlib.sha256("|".join(teile).encode()).hexdigest()
        with override_settings(SECRET_KEY="beispiel-geheimnis-eins-0123456789-abcdefghijklmnop"):
            erster = schluessel(*teile)
        with override_settings(SECRET_KEY="beispiel-geheimnis-zwei-0123456789-abcdefghijklmnop"):
            zweiter = schluessel(*teile)
        self.assertNotIn(ohne_geheimnis, (erster, zweiter))
        self.assertNotEqual(erster, zweiter)
        self.assertEqual(len(erster), 64)

    def test_after_five_wrong_passwords_even_the_right_one_is_refused_for_15_minutes(self):
        for _ in range(5):
            self.assertFalse(self.anmelden("falsch"))
        self.assertFalse(self.anmelden(self.PASSWORT))
        # Gespeichert sind nur Hashes, weder Adresse noch Benutzername.
        self.assertFalse(Versuchszaehler.objects.filter(schluessel__icontains="demo").exists())
        self.assertFalse(Versuchszaehler.objects.filter(schluessel__icontains="127.0.0.1").exists())
        later = timezone.now() + timezone.timedelta(minutes=15, seconds=1)
        with patch("service_calendar.begrenzung.timezone.now", return_value=later):
            self.assertTrue(self.anmelden(self.PASSWORT))

    def test_a_successful_login_resets_the_count_for_this_account(self):
        for _ in range(4):
            self.anmelden("falsch")
        self.assertTrue(self.anmelden(self.PASSWORT))
        self.client.logout()
        for _ in range(4):
            self.anmelden("falsch")
        self.assertTrue(self.anmelden(self.PASSWORT))

    def test_other_addresses_and_trying_many_names_are_handled_separately(self):
        for _ in range(5):
            self.anmelden("falsch")
        # Der Inhaber an einer anderen Adresse wird nicht ausgesperrt.
        self.assertTrue(self.anmelden(self.PASSWORT, client=Client(), REMOTE_ADDR="198.51.100.7"))
        # Viele Benutzernamen von einer Adresse: nach 20 Fehlversuchen ist auch diese gesperrt.
        other = Client()
        for number in range(20):
            self.anmelden("falsch", name=f"name-{number}", client=other, REMOTE_ADDR="203.0.113.9")
        self.assertFalse(self.anmelden(self.PASSWORT, client=other, REMOTE_ADDR="203.0.113.9"))

    def geraet_von(self, client):
        from .begrenzung import GERAET_COOKIE
        cookie = client.cookies.get(GERAET_COOKIE)
        return cookie.value if cookie is not None else None

    def bekanntes_geraet(self):
        """Ein Client, der sich einmal vollständig angemeldet hat und danach abgemeldet ist."""
        from .begrenzung import GERAET_COOKIE
        client = Client()
        self.assertTrue(self.anmelden(self.PASSWORT, client=client, REMOTE_ADDR="192.0.2.50"))
        wert = self.geraet_von(client)
        self.assertTrue(wert)
        client.logout()  # löscht im Testclient alle Cookies; das Gerät behält seins
        client.cookies[GERAET_COOKIE] = wert
        return client

    def test_many_addresses_against_one_account_lock_only_unknown_devices(self):
        handy = self.bekanntes_geraet()
        for number in range(10):
            self.anmelden("falsch", client=Client(), REMOTE_ADDR=f"203.0.113.{number + 1}")
        # Ein neues Gerät an einer neuen Adresse: auch mit richtigem Passwort gesperrt.
        self.assertFalse(self.anmelden(self.PASSWORT, client=Client(), REMOTE_ADDR="198.51.100.20"))
        # Das bekannte Gerät des Inhabers kommt trotzdem herein, auch von einer gesperrten Adresse.
        self.assertTrue(self.anmelden(self.PASSWORT, client=handy, REMOTE_ADDR="203.0.113.1"))

    def test_the_daily_limits_outlast_the_quarter_hours(self):
        start = timezone.now()
        for runde in range(3):
            with patch("service_calendar.begrenzung.timezone.now", return_value=start + timezone.timedelta(minutes=16 * runde)):
                for number in range(10):
                    self.anmelden("falsch", client=Client(), REMOTE_ADDR=f"203.0.{runde}.{number + 1}")
        with patch("service_calendar.begrenzung.timezone.now", return_value=start + timezone.timedelta(minutes=16 * 4)):
            self.assertFalse(self.anmelden(self.PASSWORT, client=Client(), REMOTE_ADDR="198.51.100.30"))
        with patch("service_calendar.begrenzung.timezone.now", return_value=start + timezone.timedelta(days=1, minutes=1)):
            self.assertTrue(self.anmelden(self.PASSWORT, client=Client(), REMOTE_ADDR="198.51.100.30"))

    def test_a_known_device_has_its_own_limit_and_loses_trust_with_a_new_password(self):
        handy = self.bekanntes_geraet()
        for _ in range(10):
            self.assertFalse(self.anmelden("falsch", client=handy))
        self.assertFalse(self.anmelden(self.PASSWORT, client=handy))
        # Fehlversuche vom bekannten Gerät zählen nicht gegen das Konto.
        self.assertTrue(self.anmelden(self.PASSWORT, client=Client(), REMOTE_ADDR="198.51.100.40"))
        user = get_user_model().objects.get(username="demo-admin")
        from .begrenzung import bekanntes_geraet
        from django.test import RequestFactory
        anfrage = RequestFactory().get("/")
        anfrage.COOKIES = {k: v.value for k, v in handy.cookies.items()}
        self.assertIsNotNone(bekanntes_geraet(anfrage, user))
        user.set_password("Another-fictional-pass-43!")
        user.save()
        self.assertIsNone(bekanntes_geraet(anfrage, user))
        other = get_user_model().objects.create_user("demo-other", "other@example.test", self.PASSWORT)
        self.assertIsNone(bekanntes_geraet(anfrage, other))

    @override_settings(SESSION_COOKIE_SECURE=True)
    def test_the_device_cookie_is_protected_and_expires(self):
        from .begrenzung import GERAET_COOKIE, GERAET_DAUER
        client = Client()
        self.assertTrue(self.anmelden(self.PASSWORT, client=client))
        cookie = client.cookies[GERAET_COOKIE]
        self.assertTrue(cookie["httponly"])
        self.assertTrue(cookie["secure"])
        self.assertEqual(cookie["samesite"], "Lax")
        self.assertEqual(int(cookie["max-age"]), GERAET_DAUER)

    def test_an_own_account_cannot_erase_failed_attempts(self):
        get_user_model().objects.create_superuser("demo-attacker", "attacker@example.test", self.PASSWORT)
        angreifer = dict(REMOTE_ADDR="203.0.113.70")
        for number in range(19):
            self.anmelden("falsch", name=f"name-{number}", client=Client(), **angreifer)
        self.assertTrue(self.anmelden(self.PASSWORT, name="demo-attacker", client=Client(), **angreifer))
        self.anmelden("falsch", name="name-x", client=Client(), **angreifer)
        self.assertFalse(self.anmelden(self.PASSWORT, client=Client(), **angreifer))

    def test_ipv6_addresses_count_per_64_network(self):
        for number in range(5):
            self.anmelden("falsch", client=Client(), REMOTE_ADDR=f"2001:db8:1:2::{number + 1}")
        self.assertFalse(self.anmelden(self.PASSWORT, client=Client(), REMOTE_ADDR="2001:db8:1:2:ffff::9"))
        self.assertTrue(self.anmelden(self.PASSWORT, client=Client(), REMOTE_ADDR="2001:db8:1:3::1"))

    def test_a_lockout_looks_like_a_wrong_password_for_any_name(self):
        for number in range(10):
            self.anmelden("falsch", client=Client(), REMOTE_ADDR=f"203.0.113.{number + 1}")
        gesperrt = Client().post(reverse("admin:login"), {"username": "demo-admin", "password": self.PASSWORT},
                                 REMOTE_ADDR="198.51.100.80")
        unbekannt = Client().post(reverse("admin:login"), {"username": "niemand", "password": "falsch"},
                                  REMOTE_ADDR="198.51.100.81")
        self.assertEqual(gesperrt.status_code, unbekannt.status_code)
        self.assertEqual(gesperrt.context["form"].errors, unbekannt.context["form"].errors)

    def test_the_fly_client_address_counts_only_behind_the_internal_proxy(self):
        from .begrenzung import absender
        from django.test import RequestFactory
        factory = RequestFactory()
        behind_proxy = factory.post("/", REMOTE_ADDR="172.16.5.2", HTTP_FLY_CLIENT_IP="198.51.100.7")
        direct = factory.post("/", REMOTE_ADDR="198.51.100.8", HTTP_FLY_CLIENT_IP="192.0.2.1")
        broken = factory.post("/", REMOTE_ADDR="172.16.5.2", HTTP_FLY_CLIENT_IP="kein-ip")
        self.assertEqual(absender(behind_proxy), "198.51.100.7")
        self.assertEqual(absender(direct), "198.51.100.8")
        self.assertEqual(absender(broken), "172.16.5.2")


class ZweiFaktorTests(TestCase):
    """Nach dem Passwort ein Code aus der Authenticator-App (erfundene Daten)."""

    PASSWORT = "Fictional-test-pass-42!"
    # Testschlüssel aus RFC 6238 ("12345678901234567890" in Base32).
    RFC_GEHEIMNIS = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"

    def setUp(self):
        self.user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", self.PASSWORT)

    def einschalten(self):
        from .models import ZweiFaktor
        from . import zweifaktor
        eintrag = ZweiFaktor.objects.create(benutzer=self.user, geheimnis=zweifaktor.neues_geheimnis())
        codes = zweifaktor.aktivieren(eintrag, zweifaktor.code_fuer(eintrag.geheimnis, zweifaktor.aktueller_schritt()))
        eintrag.refresh_from_db()
        eintrag.letzter_schritt = 0  # der Bestätigungscode soll im Test erneut gelten
        eintrag.save()
        return eintrag, codes

    def anmelden(self):
        return self.client.post(reverse("admin:login"), {
            "username": "demo-admin", "password": self.PASSWORT, "next": reverse("admin:index")})

    def aktueller_code(self, eintrag):
        from . import zweifaktor
        return zweifaktor.code_fuer(eintrag.geheimnis, zweifaktor.aktueller_schritt())

    def test_codes_match_the_rfc_test_values(self):
        from . import zweifaktor
        self.assertEqual(zweifaktor.code_fuer(self.RFC_GEHEIMNIS, 59 // 30), "287082")
        self.assertEqual(zweifaktor.code_fuer(self.RFC_GEHEIMNIS, 1111111109 // 30), "081804")
        self.assertEqual(zweifaktor.passender_schritt(self.RFC_GEHEIMNIS, "287 082", jetzt=59 + 30), 1)
        self.assertIsNone(zweifaktor.passender_schritt(self.RFC_GEHEIMNIS, "287082", jetzt=59 + 90))
        link = zweifaktor.einrichtungslink(self.RFC_GEHEIMNIS, "demo-admin")
        self.assertTrue(link.startswith("otpauth://totp/"))
        self.assertIn("secret=" + self.RFC_GEHEIMNIS, link)

    def test_without_two_factor_the_password_is_enough(self):
        self.anmelden()
        self.assertEqual(self.client.get(reverse("admin:index")).status_code, 200)

    def test_after_the_password_every_page_waits_for_the_code(self):
        eintrag, _ = self.einschalten()
        self.anmelden()
        pruefen = reverse("admin:service_calendar_zweifaktor_pruefen")
        response = self.client.get(reverse("admin:service_calendar_calendarrequest_changelist"))
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response["Location"].startswith(pruefen + "?next="))
        self.assertEqual(self.client.post(reverse("admin:service_calendar_calendarclosedday_add"), {}).status_code, 403)
        self.assertEqual(self.client.get(pruefen).status_code, 200)
        # Ein fremdes Ziel wird ignoriert.
        response = self.client.post(pruefen, {"code": self.aktueller_code(eintrag), "next": "https://example.test/"})
        self.assertEqual(response["Location"], reverse("admin:index"))
        self.assertEqual(self.client.get(reverse("admin:index")).status_code, 200)

    def test_a_code_works_only_once_and_recovery_codes_too(self):
        eintrag, codes = self.einschalten()
        pruefen = reverse("admin:service_calendar_zweifaktor_pruefen")
        code = self.aktueller_code(eintrag)
        self.anmelden()
        self.assertEqual(self.client.post(pruefen, {"code": code}).status_code, 302)
        self.client.logout()
        self.anmelden()
        self.assertEqual(self.client.post(pruefen, {"code": code}).status_code, 200)  # schon verbraucht
        self.assertEqual(self.client.post(pruefen, {"code": codes[0].upper()}).status_code, 302)
        eintrag.refresh_from_db()
        self.assertEqual(len(eintrag.notfallcodes), len(codes) - 1)
        self.assertNotIn(codes[0], json.dumps(eintrag.notfallcodes))  # nur Hashes gespeichert
        self.client.logout()
        self.anmelden()
        self.assertEqual(self.client.post(pruefen, {"code": codes[0]}).status_code, 200)

    def test_the_device_becomes_known_only_after_the_code(self):
        from .begrenzung import GERAET_COOKIE
        eintrag, _ = self.einschalten()
        self.anmelden()
        self.assertNotIn(GERAET_COOKIE, self.client.cookies)
        self.client.post(reverse("admin:service_calendar_zweifaktor_pruefen"), {"code": self.aktueller_code(eintrag)})
        self.assertTrue(self.client.cookies[GERAET_COOKIE].value)

    def test_wrong_codes_count_towards_the_lockout_and_log_out(self):
        self.einschalten()
        pruefen = reverse("admin:service_calendar_zweifaktor_pruefen")
        self.anmelden()
        for _ in range(4):
            self.assertEqual(self.client.post(pruefen, {"code": "000000"}).status_code, 200)
        response = self.client.post(pruefen, {"code": "000000"})
        self.assertEqual(response["Location"], reverse("admin:login"))
        self.assertNotIn("_auth_user_id", self.client.session)

    def test_setting_up_on_the_phone_and_switching_off_again(self):
        from .models import ZweiFaktor
        from . import zweifaktor
        self.client.force_login(self.user)
        seite = reverse("admin:service_calendar_zweifaktor_changelist")
        self.assertContains(self.client.get(seite), "Einrichten")
        response = self.client.post(seite, {"aktion": "starten"})
        eintrag = ZweiFaktor.objects.get(benutzer=self.user)
        self.assertContains(response, "otpauth://totp/")
        self.assertContains(response, zweifaktor.lesbarer_schluessel(eintrag.geheimnis))
        self.assertContains(self.client.post(seite, {"aktion": "bestaetigen", "code": "000000"}), "stimmt nicht")
        response = self.client.post(seite, {"aktion": "bestaetigen", "code": self.aktueller_code(eintrag)})
        self.assertContains(response, "Notfallcodes")
        eintrag.refresh_from_db()
        self.assertTrue(eintrag.aktiv)
        # Das Geheimnis erscheint nach dem Einschalten nicht mehr.
        self.assertNotContains(self.client.get(seite), eintrag.geheimnis[:8])
        eintrag.letzter_schritt = 0
        eintrag.save()
        self.client.post(seite, {"aktion": "abschalten", "code": self.aktueller_code(eintrag)})
        self.assertFalse(ZweiFaktor.objects.filter(benutzer=self.user).exists())

    def test_the_emergency_command_switches_it_off(self):
        from io import StringIO
        from django.core.management import CommandError, call_command
        from .models import ZweiFaktor
        self.einschalten()
        out = StringIO()
        call_command("zweifaktor_aus", "demo-admin", stdout=out)
        self.assertIn("ausgeschaltet", out.getvalue())
        self.assertFalse(ZweiFaktor.objects.exists())
        with self.assertRaises(CommandError):
            call_command("zweifaktor_aus", "demo-admin", stdout=StringIO())
