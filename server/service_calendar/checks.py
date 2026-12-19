import json
from datetime import date, datetime, time
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core import mail
from django.core.cache import cache
from django.test import Client, TestCase, override_settings
from django.utils import timezone
from django.urls import reverse

from .models import CalendarAppointment, CalendarRequest
from .paths import safe_admin_path


class CalendarTests(TestCase):
    day = date(2028, 2, 3)

    def add(self, start, end):
        appointment = CalendarAppointment(date=self.day, start_time=time.fromisoformat(start), end_time=time.fromisoformat(end))
        appointment.full_clean()
        appointment.save()
        return appointment

    def test_public_data_is_only_last_end_plus_hour(self):
        # Saved out of order: the latest end counts, not the last entry.
        self.add("10:40", "11:40")
        self.add("08:00", "09:00")
        response = self.client.get("/api/calendar-availability/", {"month": "2028-02"})
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response["Cache-Control"])
        # Compare the whole answer, so any additional field fails the test.
        february = [date(2028, 2, number) for number in range(1, 30)]
        days = {day.isoformat(): "09:00" if day.weekday() < 5 else None for day in february}
        days[self.day.isoformat()] = "12:40"
        self.assertEqual(response.json(), {"month": "2028-02", "days": days})

    def test_days_marked_unavailable_in_the_admin_are_closed(self):
        # The service image's older list "Nicht verfügbare Tage"; only its dates are read.
        unavailable = MagicMock()
        unavailable.objects.filter.return_value.values_list.return_value = [self.day]
        with patch("service_calendar.views.apps.get_model", return_value=unavailable) as get_model:
            response = self.client.get("/api/calendar-availability/", {"month": "2028-02"})
        get_model.assert_called_with("pages", "UnavailableDay")
        unavailable.objects.filter.assert_called_with(date__range=(date(2028, 2, 1), date(2028, 2, 29)))
        unavailable.objects.filter.return_value.values_list.assert_called_with("date", flat=True)
        days = response.json()["days"]
        self.assertIsNone(days[self.day.isoformat()])
        self.assertEqual(days["2028-02-02"], "09:00")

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
        self.assertEqual(self.client.get("/api/calendar-availability/?month=2028-02").json()["days"]["2028-02-03"], "12:40")

    def test_too_close_or_reversed_times_are_explained_and_not_saved(self):
        self.post(action="add", date="2028-02-03", start_time="10:00", end_time="11:00")
        response = self.post(action="add", date="2028-02-03", start_time="11:30", end_time="12:00")
        self.assertContains(response, "Nicht gespeichert: Zwischen zwei Terminen muss mindestens eine Stunde Abstand liegen.")
        response = self.post(action="add", date="2028-02-03", start_time="15:00", end_time="14:00")
        self.assertContains(response, "Nicht gespeichert: Das Ende muss nach dem Beginn am selben Tag liegen.")
        self.assertEqual(CalendarAppointment.objects.count(), 1)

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
        # Closed days are kept in the service image's own list; absent here, so no button.
        self.assertNotContains(full, "Ganzen Tag sperren")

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
        self.assertEqual(public.json()["days"]["2028-02-03"], "12:00")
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
        cache.clear()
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
                cache.clear()  # Each case on its own, below the rate limit.
                response = self.send(**changes)
                self.assertEqual(response.status_code, 400)
                self.assertIn(field, response.json()["errors"])
        self.assertFalse(CalendarRequest.objects.exists())

    def test_days_marked_unavailable_cannot_be_requested(self):
        with patch("service_calendar.views.blocked_days", return_value={date(2028, 2, 3)}):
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
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["owner@example.test"])
        self.assertEqual(mail.outbox[0].reply_to, ["erika@example.test"])
        self.assertIn("03.02.2028, ab 12:40 Uhr", mail.outbox[0].body)

    def test_requests_are_read_only_in_the_admin(self):
        self.send()
        user = get_user_model().objects.create_superuser("demo-admin", "admin@example.test", "Fictional-test-pass-42!")
        self.client.force_login(user)
        self.assertContains(self.client.get(reverse("admin:service_calendar_calendarrequest_changelist")), "Erika Beispiel")
        self.assertEqual(self.client.get(reverse("admin:service_calendar_calendarrequest_add")).status_code, 403)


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
        requests, appointments = overview_cards(today)
        self.assertEqual(requests["value"], "2")
        self.assertTrue(requests["attention"])
        self.assertEqual(requests["detail"], "Frühester Wunschtag: Do, 03.02.2028, ab 10:00 Uhr")
        self.assertTrue(requests["actions"][0][1].endswith("?handled__exact=0"))
        self.assertEqual(appointments["value"], "Mi, 02.02.2028")
        self.assertEqual(appointments["detail"], "09:00–10:30 Uhr · 2 geplant")

    def test_quiet_day_reads_calmly(self):
        from .templatetags.service_overview import overview_cards
        requests, appointments = overview_cards(date(2028, 2, 1))
        self.assertEqual(requests["value"], "0")
        self.assertFalse(requests["attention"])
        self.assertEqual(requests["detail"], "Alle Anfragen sind erledigt.")
        self.assertEqual(appointments["value"], "Keine")

    def test_closed_days_card_appears_when_the_image_has_its_list(self):
        from .templatetags import service_overview
        model = MagicMock()
        closed = model.objects.filter.return_value
        closed.count.return_value = 1
        closed.order_by.return_value.first.return_value = MagicMock(date=date(2028, 2, 5))
        with patch.object(service_overview, "unavailable_days", return_value=model):
            cards = service_overview.overview_cards(date(2028, 2, 1))
        self.assertEqual(cards[2]["title"], "Gesperrte Tage")
        self.assertEqual(cards[2]["detail"], "Nächster: Sa, 05.02.2028")

    def test_start_page_tags_render_escaped_links(self):
        from django.template import Context, Template
        self.request(date(2028, 2, 4), name="<b>Erika</b>")
        html = Template("{% load service_overview %}{% service_overview %}{% service_quicklinks %}").render(Context())
        self.assertIn("Auf einen Blick", html)
        self.assertIn('aria-label="1 offen"', html)
        self.assertIn(reverse("admin:service_calendar_calendarrequest_changelist") + "?handled__exact=0", html)
        self.assertNotIn("<b>Erika</b>", html)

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
