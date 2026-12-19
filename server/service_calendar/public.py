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
