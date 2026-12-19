import json
from datetime import timedelta
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError, URLError

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.utils import timezone

from pages import housing_live
from pages.housing_api import make_housing_auth_token
from pages.models import HousingApiBudget, HousingLakeOffer, HousingLakeRefresh


URL = "/wohnungssuche-api/lake-offers/"
REFRESH = URL + "refresh/"
KEY = "fictional-somantic-test-key"


def listing(number=1, **overrides):
    return {"node": {
        "title": f"Fiktive Wohnung {number}", "city": "Konstanz", "zipcode": 78462, "source": "Beispielportal",
        "url": f"https://housing.example.test/offer/{number}", "action": "mieten", "is_active": True, "currency": "EUR",
        "rent_price": 800, "warm_rent_price": 1000, "rooms": 2.5, "square_meter": 65,
        "has_balcony": True, "has_kitchen": False, "has_elevator": None, "uptime_date": "2026-01-05T10:00:00+01:00", **overrides,
    }}


@override_settings(HOUSING_SOMANTIC_ENABLED=True, HOUSING_SOMANTIC_API_KEY=KEY, HOUSING_SOMANTIC_MONTHLY_LIMIT=45)
class HousingLakeOfferTests(TestCase):
    def setUp(self):
        users = get_user_model().objects
        self.owner = self.header(users.create_superuser(username="housing-owner-example"))
        self.guest = self.header(users.create_user(username="housing-visitor-example", is_staff=True))
        for target in ("build_opener", "time.sleep"):
            patcher = patch(f"pages.housing_live.{target}")
            setattr(self, target.split(".")[-1], patcher.start())
            self.addCleanup(patcher.stop)
        # The pause between two pages is skipped here, so the reservation must not wait either.
        patcher = patch("pages.housing_live.REQUEST_GAP_SECONDS", 0)
        patcher.start()
        self.addCleanup(patcher.stop)

    @staticmethod
    def header(user):
        return {"HTTP_AUTHORIZATION": f"Token {make_housing_auth_token(user)}"}

    def pages(self, *pages):
        """Each page is a list of offers, an exception or a raw payload."""
        answers = []
        for page in pages:
            if isinstance(page, Exception):
                answers.append(page)
                continue
            response = MagicMock()
            data = page if isinstance(page, dict) else {"data": {"all_appartments": {"edges": page}}}
            response.__enter__.return_value.read.return_value = json.dumps(data).encode()
            answers.append(response)
        self.build_opener.return_value.open.side_effect = answers

    def queries(self):
        return [json.loads(call.args[0].data)["query"] for call in self.build_opener.return_value.open.call_args_list]

    def refresh(self):
        return self.client.post(REFRESH, **self.owner)

    def test_only_the_owner_sees_offers_or_spends_requests(self):
        self.pages([listing()])
        self.assertEqual(self.refresh().status_code, 200)
        self.build_opener.reset_mock()
        self.assertEqual(self.client.get(URL).status_code, 401)
        self.assertEqual(self.client.post(REFRESH).status_code, 401)
        self.assertEqual(self.client.get(URL, **self.guest).json(), {"owner": False, "results": []})
        self.assertEqual(self.client.post(REFRESH, **self.guest).status_code, 403)
        self.assertEqual(self.client.get(REFRESH, **self.owner).status_code, 405)
        self.assertNotIn("Fiktive Wohnung", self.client.get("/wohnungssuche-api/listings/", **self.guest).content.decode())
        self.build_opener.assert_not_called()
        self.assertEqual(HousingApiBudget.objects.get().requests, 1)

    def test_reading_never_asks_the_provider(self):
        data = self.client.get(URL, **self.owner).json()
        self.assertEqual((data["owner"], data["due"], data["results"], data["updated_at"]), (True, True, [], None))
        self.build_opener.assert_not_called()
        self.assertEqual(HousingApiBudget.objects.count(), 0)

    def test_refresh_stores_only_safe_display_fields(self):
        self.pages([listing(description="not stored", street="not stored", images=["not stored"])])
        response = self.refresh()
        data = response.json()
        offer = data["results"][0]
        self.assertEqual({key: offer[key] for key in ("title", "source_name", "city", "zipcode", "original_url", "cold_rent", "warm_rent",
                                                      "rooms", "living_area", "balcony", "fitted_kitchen", "elevator", "status")}, {
            "title": "Fiktive Wohnung 1", "source_name": "Beispielportal", "city": "Konstanz", "zipcode": "78462",
            "original_url": "https://housing.example.test/offer/1", "cold_rent": 800, "warm_rent": 1000, "rooms": 2.5,
            "living_area": 65, "balcony": True, "fitted_kitchen": None, "elevator": None, "status": "listed",
        })
        self.assertEqual((data["complete"], data["due"], data["remaining"]), (True, False, 44))
        self.assertNotIn("not stored", json.dumps(HousingLakeOffer.objects.get().data))
        self.assertNotIn(KEY, response.content.decode())
        self.assertIn("no-store", response["Cache-Control"])
        self.assertIn("Authorization", response["Vary"])
        self.assertIn("noindex", response["X-Robots-Tag"])
        request = self.build_opener.return_value.open.call_args.args[0]
        self.assertEqual(request.full_url, housing_live.API_URL)
        self.assertEqual(request.get_header("X-api-key"), KEY)
        self.assertIsInstance(self.build_opener.call_args.args[0], housing_live.NoRedirect)
        query = self.queries()[0]
        self.assertIn('action: "mieten"', query)
        self.assertIn("zipcode_in: [78224, ", query)
        self.assertIn("per_page: 100, page: 1,", query)
        self.assertEqual(query.count("{"), query.count("}"))

    @patch("pages.housing_live.PAGE_SIZE", 2)
    def test_a_full_run_reads_all_pages_and_each_counts(self):
        self.pages([listing(1), listing(2)], [listing(2), listing(3)], [listing(4)])
        data = self.refresh().json()
        self.assertEqual({offer["title"][-1] for offer in data["results"]}, {"1", "2", "3", "4"})
        self.assertTrue(data["complete"])
        self.assertEqual(data["remaining"], 42)
        self.assertIn("page: 3,", self.queries()[2])
        self.assertNotIn("uptime_date_gt", self.queries()[0])

    @patch("pages.housing_live.PAGE_SIZE", 1)
    def test_a_refresh_never_reads_more_than_the_page_limit(self):
        self.pages(*[[listing(n)] for n in range(1, 20)])
        data = self.refresh().json()
        self.assertEqual((data["count"], data["complete"]), (housing_live.FULL_PAGES, False))

    def age(self, **delta):
        """Pretend that everything so far happened some time ago."""
        for refresh in HousingLakeRefresh.objects.all():
            refresh.started_at -= timedelta(**delta)
            refresh.save()
        for offer in HousingLakeOffer.objects.all():
            offer.first_seen -= timedelta(**delta)
            offer.last_seen -= timedelta(**delta)
            offer.save()

    def test_between_full_runs_only_new_offers_are_requested(self):
        self.pages([listing(1), listing(2)])
        self.refresh()
        self.age(days=2)
        self.assertTrue(self.client.get(URL, **self.owner).json()["due"])
        self.build_opener.reset_mock()
        self.pages([listing(3, uptime_date=timezone.now().isoformat())])
        results = {offer["title"][-1]: offer["status"] for offer in self.refresh().json()["results"]}
        self.assertEqual(results, {"1": "listed", "2": "listed", "3": "new"})
        self.assertIn("uptime_date_gt: ", self.queries()[0])
        # A quiet day is no failure.
        self.age(days=2)
        self.pages([])
        response = self.refresh()
        self.assertEqual((response.status_code, response.json()["count"]), (200, 3))

    def test_the_next_full_run_updates_prices_and_removes_gone_offers(self):
        self.pages([listing(1), listing(2)])
        self.refresh()
        self.age(days=16)
        self.pages([listing(2, rent_price=750), listing(3)])
        results = {offer["title"][-1]: offer["cold_rent"] for offer in self.refresh().json()["results"]}
        self.assertEqual(results, {"2": 750, "3": 800})

    @patch("pages.housing_live.PAGE_SIZE", 1)
    def test_an_interrupted_full_run_keeps_offers_and_waits_before_the_next(self):
        self.pages([listing(1)], [])
        self.refresh()
        self.age(days=16)
        self.pages([listing(2)], URLError("offline"))
        data = self.refresh().json()
        self.assertEqual(data["count"], 2)
        self.assertEqual(housing_live.refresh_plan(timezone.now()), (False, False))
        self.age(days=3)
        self.assertEqual(housing_live.refresh_plan(timezone.now()), (True, True))

    def test_the_budget_lasts_for_the_month_and_the_next_full_run(self):
        self.pages([listing(1)])
        self.refresh()
        self.age(days=2)
        HousingLakeRefresh.objects.update(requests=10)
        with patch("pages.housing_live.timezone.localdate", return_value=timezone.localdate().replace(day=1)):
            HousingApiBudget.objects.update(requests=45 - 11)
            # One request is left beside the next full run: not today.
            self.assertEqual(housing_live.refresh_plan(timezone.now()), (False, False))
            HousingApiBudget.objects.update(requests=5)
            self.assertEqual(housing_live.refresh_plan(timezone.now()), (True, False))

    def test_copies_on_several_portals_appear_once(self):
        self.pages([listing(1, title="Helle  Wohnung", source="immowelt", uptime_date="2026-01-06T10:00:00+01:00"),
                    listing(2, title="helle Wohnung", source="immoscout", rent_price=820), listing(3, title="Helle Wohnung", square_meter=40)])
        results = self.refresh().json()["results"]
        self.assertEqual(len(results), 2)
        self.assertEqual((results[0]["source_name"], results[0]["cold_rent"]), ("Immowelt", 800))
        self.assertEqual(results[0]["also_on"], [{"source_name": "ImmoScout24", "url": "https://housing.example.test/offer/2"}])

    def test_other_offers_are_recognized_by_their_title(self):
        for title, kind, temporary in (
            ("Großes WG-Zimmer mit Balkon", "WG-Zimmer", False), ("3er-WG am See", "WG-Zimmer", False),
            ("Wohnung zu vermieten, WG geeignet", "", False), ("Suche Wohnung in Konstanz", "Gesuch", False),
            ("Suche dringend Nachmieter", "", False), ("Nachmieter gesucht", "", False),
            ("Sonnige Ferienwohnung", "Ferienwohnung", False), ("Wohnen wo andere Urlaub machen", "", False),
            ("WOHNEN AUF ZEIT: möbliert", "", True), ("Wohnung zur Zwischenmiete", "", True), ("Unbefristete Wohnung", "", False),
        ):
            with self.subTest(title=title):
                self.assertEqual((housing_live.offer_kind({"title": title}), bool(housing_live.TEMPORARY.search(title.casefold()))), (kind, temporary))
        self.assertEqual(housing_live.offer_kind({"title": "Am See", "holiday": True}), "Ferienwohnung")

    def test_towns_follow_the_postcode(self):
        for zipcode, city, expected in (("78462", "Konstanz Paradies", ("Konstanz", "Paradies")), ("78224", "Singen (Hohentwiel)", ("Singen", "")),
                                        ("78315", "Radolfzell am Bodensee", ("Radolfzell", "")), ("88709", "Hagnau am Bodensee", ("Hagnau", ""))):
            self.assertEqual(housing_live.lake_town({"zipcode": zipcode, "city": city}), expected)

    def test_failures_keep_the_list_hide_details_and_do_not_repeat(self):
        self.pages([listing()])
        self.refresh()
        for answer, code in ((URLError(KEY), "provider_unavailable"), (HTTPError(housing_live.API_URL, 401, KEY, {}, None), "provider_auth"),
                             (HTTPError(housing_live.API_URL, 429, KEY, {}, None), "provider_limit"),
                             ({"errors": [{"message": KEY}]}, "provider_unavailable")):
            with self.subTest(code=code):
                HousingApiBudget.objects.update(next_request_at=timezone.now())
                self.pages(answer)
                response = self.refresh()
                self.assertEqual(response.json()["code"], code)
                self.assertNotIn(KEY, response.content.decode())
                data = self.client.get(URL, **self.owner).json()
                self.assertEqual((data["count"], data["due"]), (1, False))
                self.assertIsNotNone(data["updated_at"])
        self.assertEqual(HousingApiBudget.objects.get().requests, 5)

    def test_an_empty_answer_is_only_a_fault_in_a_full_run(self):
        self.pages([listing()])
        self.refresh()
        self.pages([])
        response = self.refresh()
        self.assertEqual((response.status_code, response.json()["count"]), (200, 1))
        HousingLakeRefresh.objects.update(started_at=timezone.now() - housing_live.FULL_EVERY - timedelta(hours=1))
        self.pages([])
        self.assertEqual(self.refresh().json()["code"], "provider_unavailable")
        self.assertEqual(self.client.get(URL, **self.owner).json()["count"], 1)

    def test_a_running_refresh_and_the_monthly_budget_block_requests(self):
        running = HousingLakeRefresh.objects.create(started_at=timezone.now())
        response = self.refresh()
        self.assertEqual((response.status_code, response.json()["code"]), (429, "cooldown"))
        self.assertIn("Retry-After", response)
        running.delete()
        HousingApiBudget.objects.create(month=housing_live.month_start(), requests=45, next_request_at=timezone.now())
        response = self.refresh()
        self.assertEqual((response.status_code, response.json()["code"], response.json()["remaining"]), (429, "monthly_limit", 0))
        self.assertFalse(self.client.get(URL, **self.owner).json()["due"])
        self.build_opener.assert_not_called()

    def test_without_key_or_switch_nothing_is_requested(self):
        for setting in ({"HOUSING_SOMANTIC_API_KEY": ""}, {"HOUSING_SOMANTIC_ENABLED": False}):
            with self.subTest(setting=setting), override_settings(**setting):
                self.assertEqual(self.refresh().json()["code"], "not_configured")
                data = self.client.get(URL, **self.owner).json()
                self.assertEqual((data["enabled"], data["due"]), (False, False))
        self.assertEqual(HousingApiBudget.objects.count(), 0)
        self.build_opener.assert_not_called()

    @override_settings(HOUSING_SOMANTIC_MONTHLY_LIMIT=999)
    def test_free_tier_hard_cap_cannot_be_raised_by_configuration(self):
        self.assertEqual(housing_live.monthly_limit(), 50)

    def test_unsafe_inactive_and_sale_results_are_dropped(self):
        self.pages([listing(1, warm_rent_price=None), listing(2, action="kaufen"), listing(3, is_active=False), listing(4, currency="USD"), listing(8, currency="euro"),
                    listing(5, url="javascript:alert(1)"), listing(6, url="https://name:password@housing.example.test/"), listing(7, source="")])
        results = self.refresh().json()["results"]
        self.assertEqual([(offer["title"], offer["warm_rent"]) for offer in results], [("Fiktive Wohnung 1", None), ("Fiktive Wohnung 8", 1000)])

    def test_oversized_responses_fail_closed(self):
        response = MagicMock()
        response.__enter__.return_value.read.return_value = b"x" * (housing_live.MAX_RESPONSE_BYTES + 1)
        self.build_opener.return_value.open.side_effect = [response]
        self.assertEqual(self.refresh().json()["code"], "provider_unavailable")

    def test_redirects_never_forward_the_api_key(self):
        handler = housing_live.NoRedirect()
        self.assertIsNone(handler.redirect_request(None, None, 302, "", {}, "https://other.example.test/"))
