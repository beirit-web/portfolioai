from decimal import Decimal

from django import forms
from django.template.loader import render_to_string

from .definitions import OPTIONAL_FIELDS, TEMPLATES


# Section 551 BGB: the deposit is limited to three rents without operating costs.
DEPOSIT_RENTS = 3


def euro(value):
    return f"{value:,.2f}".translate(str.maketrans({",": ".", ".": ","})) + " €"


class ContractForm(forms.Form):
    def __init__(self, template_key, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.template_key = template_key
        self.definition = TEMPLATES[template_key]
        for _, _, name, label, kind, placeholder in self.definition["fields"]:
            attrs = {"id": name, "placeholder": placeholder, "autocomplete": "off",
                     "aria-describedby": f"{name}-error"}
            options = {"label": label, "required": name not in OPTIONAL_FIELDS,
                       "error_messages": {"required": "Pflichtfeld"}}
            if kind == "date":
                field = forms.DateField(
                    **options, input_formats=["%Y-%m-%d"],
                    widget=forms.DateInput(format="%Y-%m-%d", attrs={**attrs, "type": "date"}),
                )
            elif kind == "select":
                choices = self.definition.get("choices", {}).get(name, [])
                attrs.pop("placeholder")
                field = forms.ChoiceField(
                    **options, choices=[("", "Bitte wählen"), *((choice, choice) for choice in choices)],
                    widget=forms.Select(attrs=attrs),
                )
            elif kind == "number":
                field = forms.DecimalField(
                    **options, min_value=Decimal("0"), max_digits=12, decimal_places=2,
                    widget=forms.NumberInput(attrs={**attrs, "step": "0.01", "min": "0",
                                                   "aria-label": f"{label} in Euro"}),
                )
            else:
                widget = forms.Textarea if kind == "textarea" else forms.TextInput
                if kind == "textarea":
                    attrs["rows"] = 2
                field = forms.CharField(**options, max_length=5000, widget=widget(attrs=attrs))
            self.fields[name] = field

    def clean(self):
        data = super().clean()
        for name, (other, answer) in self.definition.get("conditions", {}).items():
            if data.get(other) != answer:
                # An answer that no longer applies neither counts nor blocks the export.
                data[name] = None
                self._errors.pop(name, None)
            elif not data.get(name) and name not in self._errors:
                self.add_error(name, forms.ValidationError("Pflichtfeld", code="required"))
        start, end = data.get("beginn"), data.get("ende")
        if start and end and end <= start:
            self.add_error("ende", forms.ValidationError("Das Mietende muss nach dem Mietbeginn liegen.", code="invalid"))
        return data

    def hints(self):
        """Advice that does not block the export."""
        self.is_valid()
        hints = {}
        if self.template_key == "rent":
            rent, deposit = self.cleaned_data.get("miete"), self.cleaned_data.get("kaution")
            if rent is not None and deposit is not None and deposit > rent * DEPOSIT_RENTS:
                hints["kaution"] = (f"Zu hoch: Erlaubt sind höchstens {DEPOSIT_RENTS} Monats-Kaltmieten, "
                                    f"hier {euro(rent * DEPOSIT_RENTS)} (§ 551 BGB).")
            if self.cleaned_data.get("mietdauer") == "befristet":
                hints["befristungsgrund"] = ("Erlaubt sind nur Eigennutzung, Abriss oder Umbau und Wohnungen für Beschäftigte "
                                             "(§ 575 BGB). Ohne gültigen Grund gilt der Vertrag als unbefristet.")
        return hints

    def rent_values(self, values):
        """Sentences and the sum that the rental text and its layout share."""
        data = self.cleaned_data
        term = f"Der Mietbeginn ist der {values['beginn'] or '_' * 16}."
        if data.get("mietdauer") == "unbefristet":
            term += " Der Vertrag läuft auf unbestimmte Zeit."
        elif data.get("mietdauer") == "befristet":
            term += f" Der Vertrag endet am {values['ende'] or '_' * 16}.\nGrund der Befristung: {values['befristungsgrund'] or '_' * 24}"
        rent, costs = data.get("miete"), data.get("nebenkosten")
        return {
            "laufzeit": term,
            "gesamtmiete": euro(rent + costs) if rent is not None and costs is not None else "",
            "nebenkostenhinweis": "Der Mieter trägt die Betriebskosten nach § 2 der Betriebskostenverordnung. "
                                  "Über die Vorauszahlung wird jährlich abgerechnet." if costs else "",
        }

    def groups(self):
        groups = {}
        conditions = self.definition.get("conditions", {})
        for key, label, name, _, kind, _ in self.definition["fields"]:
            group = groups.setdefault(key, {"key": key, "label": label, "fields": [], "count": 0})
            group["count"] += name not in conditions
            group["fields"].append({"field": self[name], "wide": kind == "textarea",
                                    "kind": kind})
        return list(groups.values())

    def document_values(self):
        """Validated display values shared by TXT export and document layouts."""
        self.is_valid()
        values = {}
        for name, field in self.fields.items():
            value = self.cleaned_data.get(name)
            if isinstance(value, Decimal):
                value = euro(value)
            elif isinstance(field, forms.DateField) and value is not None:
                value = value.strftime("%d.%m.%Y")
            values[name] = value or ""
        if self.template_key == "rent":
            values.update(self.rent_values(values))
        return values

    def document(self):
        return render_to_string(
            f"contracts/documents/{self.template_key}.txt", self.document_values(),
        ).strip()

    def validation(self):
        self.is_valid()
        errors = {name: [str(message) for message in messages]
                  for name, messages in self.errors.items()}
        invalid = [name for name, items in self.errors.as_data().items()
                   if any(item.code != "required" for item in items)]
        return {"errors": errors, "invalidFields": invalid, "hints": self.hints(), "complete": not errors}
