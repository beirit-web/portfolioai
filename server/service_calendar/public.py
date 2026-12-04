"""The public contract contains dates and earliest availability only."""
import calendar
import re
from datetime import date


def month_dates(value):
    if not re.fullmatch(r"\d{4}-\d{2}", value or ""):
        raise ValueError("Invalid month")
    year, month = map(int, value.split("-"))
    if not 2000 <= year <= 2100:
        raise ValueError("Invalid year")
    return [date(year, month, day) for day in range(1, calendar.monthrange(year, month)[1] + 1)]


def validate_availability(payload, month):
    dates = month_dates(month)
    if not isinstance(payload, dict) or payload.get("month") != month:
        raise ValueError("Unexpected month")
    values = payload.get("days")
    if not isinstance(values, dict) or set(values) != {day.isoformat() for day in dates}:
        raise ValueError("Unexpected dates")
    for value in values.values():
        if value is not None and (not isinstance(value, str) or not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", value)):
            raise ValueError("Invalid availability")
    # Reconstruct the allowlist; never forward extra data from an upstream API.
    return {"month": month, "days": {day.isoformat(): values[day.isoformat()] for day in dates}}
