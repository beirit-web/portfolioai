"""Receive the appointments of the owner's desktop calendar.

The desktop app sends, with a secret key, every appointment it marks for the
web from a given day on. Entries made in the administration are never changed:
the desktop only adds, updates and removes its own entries.
Without CALENDAR_SYNC_TOKEN in the environment this address does not exist.
"""

import hmac
import json
import logging
import os
import re
from datetime import date, time

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.http import Http404, JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from .models import CalendarAppointment

logger = logging.getLogger(__name__)
TOKEN_ENV = "CALENDAR_SYNC_TOKEN"
MIN_TOKEN = 32
MAX_BODY = 256 * 1024
MAX_EVENTS = 500
EXTERNAL_ID = re.compile(r"[A-Za-z0-9-]{1,64}")
TEXT_FIELDS = {"name": 120, "topic": 200, "address": 250}


def _authorized(request):
    expected = os.environ.get(TOKEN_ENV, "")
    if len(expected) < MIN_TOKEN:
        raise Http404
    header = request.META.get("HTTP_AUTHORIZATION", "")
    given = header[7:] if header.startswith("Bearer ") else ""
    return hmac.compare_digest(given.encode(), expected.encode())


def _event(item):
    """One appointment from the desktop, or an error text."""
    if not isinstance(item, dict):
        return None, "format"
    external_id = item.get("id")
    if not isinstance(external_id, str) or not EXTERNAL_ID.fullmatch(external_id):
        return None, "id"
    try:
        values = {
            "date": date.fromisoformat(item.get("date", "")),
            "start_time": time.fromisoformat(item.get("start", "")),
            "end_time": time.fromisoformat(item.get("end", "")),
        }
    except (TypeError, ValueError):
        return external_id, "Datum oder Uhrzeit ungültig."
    for key, limit in TEXT_FIELDS.items():
        value = item.get(key, "")
        if not isinstance(value, str):
            return external_id, "format"
        values[key] = " ".join(value.split())[:limit]
    return external_id, values


def _error_text(error):
    if hasattr(error, "message_dict"):
        return " ".join(text for texts in error.message_dict.values() for text in texts)
    return " ".join(error.messages)


def _save(external_id, values):
    entry = CalendarAppointment.objects.filter(external_id=external_id).first()
    if entry is None:
        entry = CalendarAppointment(external_id=external_id, source=CalendarAppointment.SOURCE_DESKTOP)
    elif entry.source != CalendarAppointment.SOURCE_DESKTOP:
        return "Dieser Eintrag gehört der Verwaltung."
    for key, value in values.items():
        setattr(entry, key, value)
    try:
        with transaction.atomic():
            entry.full_clean()
            entry.save()
    except ValidationError as error:
        return _error_text(error)
    except IntegrityError:
        return "Konnte nicht gespeichert werden."
    return None


@csrf_exempt  # Called by the desktop app with a secret key, never by a browser.
@require_POST
@never_cache
def sync_appointments(request):
    if not _authorized(request):
        return JsonResponse({"error": "unauthorized"}, status=401)
    if request.content_type != "application/json" or len(request.body) > MAX_BODY:
        return JsonResponse({"error": "format"}, status=400)
    try:
        data = json.loads(request.body)
        since = date.fromisoformat(data["from"])
        items = data["events"]
    except (UnicodeDecodeError, ValueError, KeyError, TypeError):
        return JsonResponse({"error": "format"}, status=400)
    if not isinstance(items, list) or len(items) > MAX_EVENTS:
        return JsonResponse({"error": "format"}, status=400)

    errors, wanted = {}, {}
    for item in items:
        external_id, result = _event(item)
        if external_id is None:
            return JsonResponse({"error": "format"}, status=400)
        if isinstance(result, str):
            errors[external_id] = result
        elif result["date"] >= since:
            wanted[external_id] = result

    desktop = CalendarAppointment.objects.filter(source=CalendarAppointment.SOURCE_DESKTOP, date__gte=since)
    removed, _ = desktop.exclude(external_id__in=[*wanted, *errors]).delete()
    # A second pass saves entries that only clashed with where another entry
    # stood before it moved in the same round.
    pending, failed = dict(wanted), {}
    for _round in range(2):
        failed = {key: problem for key, values in pending.items() if (problem := _save(key, values))}
        if not failed or len(failed) == len(pending):
            break
        pending = {key: wanted[key] for key in failed}
    errors.update(failed)
    # Counts only: names, topics and addresses stay out of the log.
    logger.info("Calendar sync: %d received, %d saved, %d removed, %d errors",
                len(items), len(wanted) - len(failed), removed, len(errors))
    return JsonResponse({"ok": not errors, "saved": len(wanted) - len(failed), "removed": removed, "errors": errors})
