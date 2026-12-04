from datetime import datetime, time, timedelta

from django.db.models import Max
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET

from .models import CalendarAppointment
from .public import month_dates


@require_GET
@never_cache
def availability(request):
    month = request.GET.get("month", "")
    try:
        dates = month_dates(month)
    except ValueError:
        return JsonResponse({"error": "invalid_month"}, status=400)
    latest = dict(CalendarAppointment.objects.filter(date__range=(dates[0], dates[-1]))
                  .values("date").annotate(latest=Max("end_time")).values_list("date", "latest"))
    days = {}
    for day in dates:
        start = datetime.combine(day, time(9))
        if day in latest:
            start = max(start, datetime.combine(day, latest[day]) + timedelta(hours=1))
        if start.second or start.microsecond:
            start = (start + timedelta(minutes=1)).replace(second=0, microsecond=0)
        days[day.isoformat()] = (
            start.strftime("%H:%M")
            if day.weekday() < 5 and start < datetime.combine(day, time(17)) else None
        )
    return JsonResponse({"month": month, "days": days})
