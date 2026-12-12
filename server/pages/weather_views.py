"""Saved weather searches of signed-in visitors."""

import json

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_POST, require_http_methods

from .models import WeatherSearch


def normalize_weather_query(value: str) -> str:
    return " ".join(str(value or "").strip().split()).lower()


def weather_search_payload(search: WeatherSearch) -> dict:
    return {
        "id": search.pk,
        "query": search.query,
        "city": search.city_label or search.query,
        "updated_at": search.updated_at.isoformat() if search.updated_at else "",
    }


@require_http_methods(["GET", "POST"])
@csrf_protect
def weather_searches_api(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "auth_required"}, status=403)

    if request.method == "GET":
        searches = WeatherSearch.objects.filter(user=request.user)[:12]
        return JsonResponse(
            {"searches": [weather_search_payload(search) for search in searches]},
            json_dumps_params={"ensure_ascii": False},
        )

    try:
        body = json.loads(request.body.decode("utf-8") or "{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "invalid_json"}, status=400)

    if not isinstance(body, dict) or any(key in body and not isinstance(body[key], str) for key in ("query", "city")):
        return JsonResponse({"error": "invalid_query"}, status=400)

    query = " ".join(str(body.get("query") or "").strip().split())
    city_label = " ".join(str(body.get("city") or "").strip().split())
    normalized_query = normalize_weather_query(query or city_label)
    if len(normalized_query) < 2:
        return JsonResponse({"error": "invalid_query"}, status=400)

    search, _ = WeatherSearch.objects.update_or_create(
        user=request.user,
        normalized_query=normalized_query[:200],
        defaults={
            "query": (query or city_label)[:200],
            "city_label": city_label[:200],
        },
    )
    searches = WeatherSearch.objects.filter(user=request.user)[:12]
    return JsonResponse(
        {
            "saved": weather_search_payload(search),
            "searches": [weather_search_payload(item) for item in searches],
        },
        json_dumps_params={"ensure_ascii": False},
    )


@require_POST
@csrf_protect
def weather_search_delete_api(request, search_id):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "auth_required"}, status=403)

    deleted, _ = WeatherSearch.objects.filter(pk=search_id, user=request.user).delete()
    return JsonResponse({"ok": True, "deleted": bool(deleted)})
