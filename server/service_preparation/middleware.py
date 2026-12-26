"""Integrate the public pages without changing the existing admin or database."""

from pathlib import Path
import os
import re

from django.http import HttpResponse

from .site import CALENDAR_REQUEST, CALENDAR_SYNC, ERROR_PAGES, PreparationSite


class PreparationMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response
        self.site = PreparationSite(Path(__file__).parent / "public")

    def __call__(self, request):
        if request.path_info == CALENDAR_REQUEST:
            # Before the login and cookie-CSRF layers of the existing backend:
            # the view accepts only cookie-free JSON from the same origin.
            from service_calendar.views import submit_request
            return submit_request(request)
        if request.path_info == CALENDAR_SYNC:
            # Also before the login layers: the view checks its own secret key.
            from service_calendar.sync import sync_appointments
            return sync_appointments(request)
        query = request.META.get("QUERY_STRING", "")
        origin = os.environ.get("SERVICE_PREPARATION_ORIGIN") or request.build_absolute_uri("/")
        result = self.site.response(request.path_info, request.method, query, origin=origin)
        if result is None:
            response = self.get_response(request)
            # Fehlerseiten des Basis-Images (HTML) durch die schlanken eigenen ersetzen; JSON bleibt.
            if (response.status_code in ERROR_PAGES
                    and response.get("Content-Type", "").startswith("text/html")):
                result = self.site.error_page(response.status_code, request.method, query, origin=origin)
            else:
                return response
        status, headers, body = result
        return HttpResponse(body, status=status, headers=headers)


PAYMENT_SOURCE = re.compile(r"paypal", re.I)
CSP_HEADERS = ("Content-Security-Policy", "Content-Security-Policy-Report-Only")


def without_payment_providers(policy):
    """Drop payment-provider sources from a CSP; a directive left empty allows nothing."""
    directives = []
    for directive in policy.split(";"):
        tokens = directive.split()
        if not tokens:
            continue
        sources = [token for token in tokens[1:] if not PAYMENT_SOURCE.search(token)]
        if tokens[1:] and not sources:
            sources = ["'none'"]
        directives.append(" ".join([tokens[0], *sources]))
    return "; ".join(directives)


class PaymentsDisabledMiddleware:
    """Outermost layer: payments stay disabled, whatever the existing backend sets."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        policy = response.headers.get("Permissions-Policy")
        if policy is not None:
            if re.search(r"\bpayment=", policy):
                policy = re.sub(r"\bpayment=\([^)]*\)", "payment=()", policy)
            else:
                policy += ", payment=()"
        else:
            policy = "payment=()"
        response.headers["Permissions-Policy"] = policy
        for name in CSP_HEADERS:
            if name in response.headers:
                response.headers[name] = without_payment_providers(response.headers[name])
        # Gilt schon unsere strenge CSP, ist die lockere Report-Only-Richtlinie des
        # Basis-Images überflüssig: Sie blockiert nichts und verwirrt beim Prüfen.
        if "Content-Security-Policy" in response.headers:
            response.headers.pop("Content-Security-Policy-Report-Only", None)
        return response
