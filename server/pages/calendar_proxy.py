"""Read only availability from the configured service; never forward sessions."""
import json
from http.client import HTTPException
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import URLValidator
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET

from service_calendar.public import month_dates, validate_availability


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


@require_GET
@never_cache
def availability_proxy(request):
    month = request.GET.get("month", "")
    try:
        month_dates(month)
    except ValueError:
        return JsonResponse({"error": "invalid_month"}, status=400)
    try:
        destination = getattr(settings, "LANGUAGE_SERVICES_DEMO_URL", "")
        URLValidator(schemes=["https"])(destination)
        parsed = urlsplit(destination)
        if parsed.username or parsed.password or parsed.query or parsed.fragment or parsed.path not in ("", "/"):
            raise ValueError("Invalid service URL")
        endpoint = destination.rstrip("/") + "/api/calendar-availability/?month=" + month
        upstream = Request(endpoint, headers={"Accept": "application/json"})
        with build_opener(NoRedirect()).open(upstream, timeout=5) as response:
            raw = response.read(16385)
            if len(raw) > 16384:
                raise ValueError("Response too large")
            payload = validate_availability(json.loads(raw), month)
    except (ValidationError, ValueError, URLError, OSError, HTTPException):
        return JsonResponse({"error": "availability_unavailable"}, status=503)
    return JsonResponse(payload)
