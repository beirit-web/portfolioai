from django.core.cache import cache
from django.test import Client, SimpleTestCase, TestCase, override_settings
from django.urls import reverse

from .definitions import OPTIONAL_FIELDS, TEMPLATES
from .forms import ContractForm


class ContractFormTests(SimpleTestCase):
    def test_all_samples_render_dates_prices_and_signatures(self):
        for key, definition in TEMPLATES.items():
            with self.subTest(template=key):
                form = ContractForm(key, definition["sample"])
                self.assertTrue(form.is_valid(), form.errors)
                text = form.document()
                self.assertIn("Unterschrift", text)
                self.assertNotIn("________________ EUR", text)
                self.assertTrue(form.validation()["complete"])
        self.assertIn("9,99 €", ContractForm("purchase", TEMPLATES["purchase"]["sample"]).document())
        self.assertIn("01.01.2026", ContractForm("rent", TEMPLATES["rent"]["sample"]).document())

    def test_webdesign_order_names_both_parties_price_rights_and_signatures(self):
        text = ContractForm("webdesign", TEMPLATES["webdesign"]["sample"]).document()
        for expected in ("Webdesign-Auftrag", "Auftraggeber:\nBäckerei Beispiel GmbH", "Festpreis: 2.400,00 €",
                         "Geplante Fertigstellung: 30.04.2026", "5. Nutzungsrechte",
                         "Unterschrift Auftraggeber:", "Unterschrift Auftragnehmer:"):
            self.assertIn(expected, text)
        empty = ContractForm("webdesign", {}).document()
        self.assertIn("Keine weiteren Vereinbarungen.", empty)
        self.assertIn("Festpreis: ________________ EUR", empty)

    def test_empty_money_is_a_placeholder_but_zero_is_a_value(self):
        self.assertIn("Monatliche Kaltmiete: ________________ EUR", ContractForm("rent", {}).document())
        self.assertIn("Monatliche Kaltmiete: 0,00 €", ContractForm("rent", {"miete": "0"}).document())

    def test_required_fields_and_optional_fields(self):
        for key in TEMPLATES:
            with self.subTest(template=key):
                form = ContractForm(key, {})
                form.is_valid()
                self.assertEqual(set(form.errors), set(form.fields) - OPTIONAL_FIELDS)
                self.assertEqual(form.validation()["invalidFields"], [])

    def test_invalid_dates_negative_prices_precision_and_oversized_text(self):
        for name, value in (("beginn", "2026-02-30"), ("miete", "-1"),
                            ("miete", "1.234"), ("miete", "NaN"),
                            ("vermieter", "A" * 5001)):
            with self.subTest(name=name, value=value[:20]):
                form = ContractForm("rent", {**TEMPLATES["rent"]["sample"], name: value})
                self.assertFalse(form.is_valid())
                self.assertIn(name, form.validation()["invalidFields"])

    def test_text_is_not_html_encoded_or_interpreted_as_a_template(self):
        text = '<script>alert("test")</script> & {{ secret }}'
        form = ContractForm("purchase", {"seller": text})
        self.assertIn(text, form.document())

    def test_document_values_format_valid_values_and_leave_missing_or_invalid_values_empty(self):
        form = ContractForm("rent", {"miete": "0", "kaution": "1234.50",
                                     "beginn": "2026-02-30", "datum": "2026-10-29"})
        values = form.document_values()
        self.assertEqual(set(values), set(form.fields) | {"laufzeit", "gesamtmiete", "nebenkostenhinweis"})
        self.assertEqual(values["gesamtmiete"], "")
        self.assertEqual(values["miete"], "0,00 €")
        self.assertEqual(values["kaution"], "1.234,50 €")
        self.assertEqual(values["beginn"], "")
        self.assertEqual(values["datum"], "29.10.2026")
        self.assertEqual(values["vermieter"], "")
        self.assertEqual(values["zusatz"], "")
        self.assertIn("beginn", form.validation()["invalidFields"])
        self.assertIn("Der Mietbeginn ist der ________________.", form.document())

    def rent(self, **values):
        return ContractForm("rent", {**TEMPLATES["rent"]["sample"], **values})

    def test_rental_text_names_total_rent_and_operating_costs(self):
        text = self.rent().document()
        self.assertIn("Nebenkosten-Vorauszahlung: 180,00 €\nGesamtmiete: 1.030,00 €", text)
        self.assertIn("jährlich abgerechnet", text)
        self.assertNotIn("jährlich abgerechnet", self.rent(nebenkosten="0").document())

    def test_deposit_above_three_rents_gives_advice_without_blocking(self):
        self.assertEqual(self.rent(kaution="2550").hints(), {})
        validation = self.rent(kaution="2550.01").validation()
        self.assertIn("2.550,00 €", validation["hints"]["kaution"])
        self.assertTrue(validation["complete"])

    def test_fixed_term_needs_an_end_after_the_start_and_a_reason(self):
        self.assertIn("auf unbestimmte Zeit", self.rent().document())
        validation = self.rent(mietdauer="befristet").validation()
        self.assertEqual((set(validation["errors"]), validation["invalidFields"]), ({"ende", "befristungsgrund"}, []))
        fixed = {"mietdauer": "befristet", "befristungsgrund": "Eigennutzung ab 2028"}
        form = self.rent(**fixed, ende="2027-12-31")
        self.assertTrue(form.validation()["complete"])
        self.assertIn("Der Vertrag endet am 31.12.2027.\nGrund der Befristung: Eigennutzung ab 2028", form.document())
        self.assertEqual(self.rent(**fixed, ende="2026-01-01").validation()["invalidFields"], ["ende"])

    def test_a_former_end_date_does_not_matter_for_an_open_term(self):
        form = self.rent(ende="2020-02-30", befristungsgrund="Früherer Grund")
        self.assertTrue(form.validation()["complete"])
        self.assertNotIn("Früherer Grund", form.document())

    def test_document_values_preserve_multiline_parties_and_numbered_agreements(self):
        party = "Alex Beispiel\n\nMusterweg 1\n12345 Musterstadt"
        agreement = "1. Schlüssel erhalten\n\n2. Zähler abgelesen\nHinweis: <unverändert>"
        form = ContractForm("rent", {**TEMPLATES["rent"]["sample"],
                                     "vermieter": party, "zusatz": agreement})
        values = form.document_values()
        self.assertEqual(values["vermieter"], party)
        self.assertEqual(values["zusatz"], agreement)
        self.assertIn(f"Vermieter:\n{party}\n\nund\nMieter:", form.document())
        self.assertIn(f"5. Weitere Vereinbarungen\n{agreement}\n\n", form.document())


@override_settings(LOGIN_REQUIRED=False, SECURE_SSL_REDIRECT=False)
class ContractViewTests(TestCase):
    def test_page_renders_form_csrf_and_app_assets(self):
        response = self.client.get(reverse("contracts:generator"))
        self.assertEqual(response.status_code, 200)
        self.assertTemplateUsed(response, "contracts/generator.html")
        self.assertContains(response, "csrfmiddlewaretoken")
        self.assertContains(response, "/static/contracts/app.js")
        self.assertContains(response, 'name="vermieter"')
        self.assertContains(response, "nicht als Entwurf gespeichert")
        self.assertIn("no-store", response["Cache-Control"])

    def test_template_query_selects_matching_form(self):
        response = self.client.get(reverse("contracts:generator"), {"template": "vehicle"})
        self.assertContains(response, 'name="fin"')
        self.assertContains(response, '"selectedTemplate": "vehicle"')

    def test_initial_markup_has_complete_navigation_and_matching_field_controls(self):
        for key in TEMPLATES:
            with self.subTest(template=key):
                response = self.client.get(reverse("contracts:generator"), {"template": key})
                self.assertContains(response, 'class="step-button"', count=5)
                self.assertContains(response, 'class="required-mark"')
                self.assertContains(response, 'class="field-optional"')
                self.assertContains(response, 'class="amount-control"')
                self.assertContains(response, 'rows="2"')
                sprite = response.context["config"]["iconsUrl"]
                self.assertIn("?v=", sprite)
                self.assertContains(response, f'<use href="{sprite}#')

    def test_preview_and_download_use_same_server_document_for_all_templates(self):
        for key, definition in TEMPLATES.items():
            with self.subTest(template=key):
                data = {"template": key, **definition["sample"]}
                preview = self.client.post(reverse("contracts:preview"), data)
                download = self.client.post(reverse("contracts:download"), data)
                self.assertEqual(preview.status_code, 200)
                self.assertEqual(download.status_code, 200)
                self.assertTrue(preview.json()["complete"])
                self.assertEqual(preview.json()["text"], download.content.decode())
                self.assertEqual(preview.json()["documentValues"], ContractForm(key, data).document_values())
                self.assertEqual(download["Content-Type"], "text/plain; charset=utf-8")
                self.assertIn(definition["fileName"], download["Content-Disposition"])
                self.assertIn("no-store", preview["Cache-Control"])
                self.assertIn("no-store", download["Cache-Control"])

    def test_incomplete_drafts_can_be_previewed_and_downloaded(self):
        preview = self.client.post(reverse("contracts:preview"), {"template": "rent"})
        self.assertFalse(preview.json()["complete"])
        self.assertIn("vermieter", preview.json()["errors"])
        self.assertEqual(preview.json()["documentValues"]["vermieter"], "")
        self.assertEqual(self.client.post(reverse("contracts:download"), {"template": "rent"}).status_code, 200)

    def test_invalid_inputs_block_download_and_return_field_errors(self):
        data = {"template": "purchase", "price": "-10"}
        preview = self.client.post(reverse("contracts:preview"), data)
        self.assertIn("price", preview.json()["invalidFields"])
        self.assertEqual(preview.json()["documentValues"]["price"], "")
        download = self.client.post(reverse("contracts:download"), data)
        self.assertEqual(download.status_code, 400)
        self.assertIn("price", download.json()["errors"])

    def test_unknown_templates_return_404(self):
        self.assertEqual(self.client.get(reverse("contracts:generator"), {"template": "unknown"}).status_code, 404)
        for endpoint in ("preview", "download"):
            self.assertEqual(self.client.post(reverse(f"contracts:{endpoint}"), {"template": "unknown"}).status_code, 404)

    def test_endpoints_require_post(self):
        for endpoint in ("preview", "download"):
            self.assertEqual(self.client.get(reverse(f"contracts:{endpoint}")).status_code, 405)

    def test_generator_answers_head_requests(self):
        # Monitoring and link checkers ask with HEAD; the page must not look broken to them.
        response = self.client.head(reverse("contracts:generator"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.content, b"")

    @override_settings(CONTRACTS_REQUEST_LIMIT=3)
    def test_preview_and_download_share_a_per_client_limit(self):
        cache.clear()
        data = {"template": "rent"}
        for endpoint in ("preview", "download", "preview"):
            self.assertEqual(self.client.post(reverse(f"contracts:{endpoint}"), data).status_code, 200)
        for endpoint in ("preview", "download"):
            response = self.client.post(reverse(f"contracts:{endpoint}"), data)
            self.assertEqual(response.status_code, 429)
            self.assertEqual(response["Retry-After"], "60")
            self.assertIn("Zu viele Anfragen", response.json()["error"])
        # Another address keeps its own budget.
        other = self.client.post(reverse("contracts:preview"), data, REMOTE_ADDR="192.0.2.7")
        self.assertEqual(other.status_code, 200)
        cache.clear()

    @override_settings(CONTRACTS_REQUEST_LIMIT=0)
    def test_limit_can_be_switched_off(self):
        for _ in range(5):
            self.assertEqual(self.client.post(reverse("contracts:preview"), {"template": "rent"}).status_code, 200)

    def test_webdesign_vat_is_a_fixed_choice(self):
        data = {"template": "webdesign", **TEMPLATES["webdesign"]["sample"]}
        self.assertIn("Umsatzsteuer: zzgl. 19 %", self.client.post(reverse("contracts:preview"), data).json()["text"])
        response = self.client.post(reverse("contracts:preview"), {**data, "ust": "7 %"})
        self.assertIn("ust", response.json()["invalidFields"])
        page = self.client.get(reverse("contracts:generator"), {"template": "webdesign"})
        self.assertContains(page, '<option value="keine (Kleinunternehmer nach § 19 UStG)">')

    def test_csrf_is_required_and_page_token_allows_post(self):
        client = Client(enforce_csrf_checks=True)
        url = reverse("contracts:preview")
        self.assertEqual(client.post(url, {"template": "rent"}).status_code, 403)
        client.get(reverse("contracts:generator"))
        token = client.cookies["csrftoken"].value
        self.assertEqual(client.post(url, {"template": "rent"}, HTTP_X_CSRFTOKEN=token).status_code, 200)
