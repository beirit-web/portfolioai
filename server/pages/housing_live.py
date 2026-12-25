"""The owner's private list of all rental offers on the German side of Lake Constance.

Somantic allows keeping the data for one's own use, but not showing it to others.
Only an administrator account can therefore read the list or spend a request;
every other account keeps the fictional offers.
"""

import json
import math
import re
import time
from calendar import monthrange
from datetime import timedelta
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.http import JsonResponse
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.utils.cache import patch_vary_headers
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .housing_api import housing_authenticated_user
from .models import HousingApiBudget, HousingLakeOffer, HousingLakeRefresh


API_URL = "https://www.somantic.net/api/graphql"
MAX_RESPONSE_BYTES = 1024 * 1024
# The provider delivers at most 100 offers per request.
PAGE_SIZE = 100
# A complete run reads every offer; in between, one request usually covers the new ones.
FULL_PAGES = 12
NEW_PAGES = 2
FULL_EVERY = timedelta(days=15)
FULL_RETRY = timedelta(days=2)
REQUEST_GAP_SECONDS = 2
# A refresh runs inside one web request, which the server ends after 60 seconds.
REFRESH_SECONDS = 40
DAILY = timedelta(hours=20)
RETRY_AFTER_FAILURE = timedelta(hours=6)
# The provider records some adverts a day late.
OVERLAP = timedelta(days=1)
NEW_FOR = timedelta(hours=48)
# Portals spell towns differently and add districts, so the postcode decides.
# The provider has no radius filter, but accepts a list of postcodes in one request.
LAKE_TOWNS = {
    78224: "Singen", 78315: "Radolfzell", 78333: "Stockach", 78337: "Öhningen", 78343: "Gaienhofen", 78345: "Moos",
    78351: "Bodman-Ludwigshafen", 78354: "Sipplingen", 78462: "Konstanz", 78464: "Konstanz", 78465: "Konstanz",
    78467: "Konstanz", 78476: "Allensbach", 78479: "Reichenau", 88045: "Friedrichshafen", 88046: "Friedrichshafen",
    88048: "Friedrichshafen", 88069: "Tettnang", 88079: "Kressbronn", 88085: "Langenargen", 88090: "Immenstaad",
    88097: "Eriskirch", 88131: "Lindau", 88142: "Wasserburg", 88149: "Nonnenhorn", 88662: "Überlingen",
    88677: "Markdorf", 88682: "Salem", 88690: "Uhldingen-Mühlhofen", 88709: "Meersburg",
}
LAKE_POSTCODES = tuple(LAKE_TOWNS)
PORTALS = {
    "immoscout": "ImmoScout24", "immowelt": "Immowelt", "kleinanzeigen": "Kleinanzeigen", "wohnungjetzt": "Wohnung-jetzt",
    "wggesucht": "WG-Gesucht", "immobiliende": "Immobilien.de", "sparkasse": "Sparkasse", "schwaebische": "Schwäbische Zeitung",
    "immobilo": "Immobilo",
}
# Entries that are no ordinary flat to rent; the page hides them at first.
OFFER_KINDS = (
    ("WG-Zimmer", re.compile(r"\bwg[- ]?zimmer|\b\d+er[- ]wg\b|\bwg\b(?!.{0,3}geeignet)|\bmitbewohner|\bfreies zimmer\b")),
    ("Gesuch", re.compile(r"^\W*(?:(?:ich|wir) )?suchen?\b(?!.*mieter)|\bwohnung gesucht\b|\bmietgesuch\b")),
    ("Ferienwohnung", re.compile(r"\bferien(?:wohnung|apartment|haus)|\bmonteur|\bkurzzeitwohnen")),
)
TEMPORARY = re.compile(r"auf zeit\b|\bzwischenmiet|\bzur zwischen|\bbefristet|\buntermiet|\buntervermiet|\bwintervermiet")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # Never forward the server-side API key to another endpoint.
        return None


class SearchError(Exception):
    def __init__(self, detail, code, status=503, retry_after=None):
        super().__init__(detail)
        self.code = code
        self.status = status
        self.retry_after = retry_after


def private_json(data, status=200):
    response = JsonResponse(data, status=status)
    response["Cache-Control"] = "private, no-store, max-age=0"
    response["X-Robots-Tag"] = "noindex, nofollow, noarchive"
    patch_vary_headers(response, ["Authorization"])
    return response


def monthly_limit():
    return max(0, min(50, int(settings.HOUSING_SOMANTIC_MONTHLY_LIMIT)))


def month_start():
    return timezone.localdate().replace(day=1)


def search_status():
    limit = monthly_limit()
    used = HousingApiBudget.objects.filter(month=month_start()).values_list("requests", flat=True).first() or 0
    return {
        "enabled": bool(settings.HOUSING_SOMANTIC_ENABLED and settings.HOUSING_SOMANTIC_API_KEY and limit),
        "monthly_limit": limit,
        "remaining": max(0, limit - used),
        "provider": "Somantic",
    }


def reserve_request():
    now = timezone.now()
    month = month_start()
    HousingApiBudget.objects.get_or_create(month=month, defaults={"next_request_at": now})
    reserved = HousingApiBudget.objects.filter(
        month=month, requests__lt=monthly_limit(), next_request_at__lte=now,
    ).update(requests=F("requests") + 1, next_request_at=now + timedelta(seconds=REQUEST_GAP_SECONDS))
    if not reserved:
        budget = HousingApiBudget.objects.get(month=month)
        if budget.requests >= monthly_limit():
            raise SearchError("Das monatliche Anfragebudget ist ausgeschöpft. Im nächsten Monat wird die Liste wieder aktualisiert.", "monthly_limit", 429)
        retry = max(1, math.ceil((budget.next_request_at - now).total_seconds()))
        raise SearchError("Die Liste wird gerade aktualisiert. Bitte warte kurz.", "cooldown", 429, retry)


def build_query(page, since=None):
    filters = f'action: "mieten", is_active: true, zipcode_in: {json.dumps(LAKE_POSTCODES)}'
    if since:
        filters += f', uptime_date_gt: "{timezone.localtime(since):%Y-%m-%dT%H:%M:%S}"'
    fields = ("title url source action currency is_active city zipcode rent_price warm_rent_price square_meter rooms "
              "has_balcony has_kitchen has_elevator use_as_holiday_property uptime_date")
    return (f'{{ all_appartments(per_page: {PAGE_SIZE}, page: {page}, order_by: "-uptime_date", filters: {{ {filters} }}) '
            f"{{ edges {{ node {{ {fields} }} }} }} }}")


def fetch_page(page, since=None):
    request = Request(API_URL, data=json.dumps({"query": build_query(page, since)}).encode("utf-8"), headers={
        "X-API-Key": settings.HOUSING_SOMANTIC_API_KEY,
        "Content-Type": "application/json",
        "Accept": "application/json",
    }, method="POST")
    try:
        with build_opener(NoRedirect()).open(request, timeout=10) as response:
            raw = response.read(MAX_RESPONSE_BYTES + 1)
            if len(raw) > MAX_RESPONSE_BYTES:
                raise ValueError("Response too large")
            data = json.loads(raw)
        if not isinstance(data, dict) or data.get("errors"):
            raise ValueError("Invalid GraphQL response")
        edges = data["data"]["all_appartments"]["edges"]
        if not isinstance(edges, list):
            raise ValueError("Invalid listing response")
        return edges[:PAGE_SIZE]
    except HTTPError as error:
        if error.code == 429:
            HousingApiBudget.objects.filter(month=month_start()).update(next_request_at=timezone.now() + timedelta(seconds=60))
            raise SearchError("Der Anbieter hat sein Anfragekontingent oder die Abrufrate begrenzt. Bitte später erneut versuchen.", "provider_limit", 429, 60) from None
        if error.code in (401, 403):
            raise SearchError("Der Zugang zur Wohnungsquelle ist nicht freigeschaltet. Bitte prüfe die lokale Konfiguration.", "provider_auth") from None
        raise SearchError("Die Wohnungsquelle ist momentan nicht erreichbar. Bitte später erneut versuchen.", "provider_unavailable", 502) from None
    except (URLError, TimeoutError, OSError, ValueError, KeyError, TypeError, UnicodeError, RecursionError):
        raise SearchError("Die Wohnungsquelle hat keine gültige Antwort geliefert. Bitte später erneut versuchen.", "provider_unavailable", 502) from None


def number(value):
    if isinstance(value, bool) or value is None:
        return None
    try:
        value = float(value)
        return value if math.isfinite(value) and value >= 0 else None
    except (ValueError, TypeError, OverflowError):
        return None


def online_since(value):
    try:
        moment = parse_datetime(value) if isinstance(value, str) else None
    except ValueError:
        return None
    if moment is None:
        return None
    return (moment if timezone.is_aware(moment) else timezone.make_aware(moment)).isoformat()


def normalize_listing(edge):
    node = edge.get("node") if isinstance(edge, dict) else None
    if not isinstance(node, dict) or node.get("action") != "mieten" or node.get("is_active") is not True:
        return None
    # Some portals write "euro" instead of "EUR".
    if str(node.get("currency")).strip().casefold() not in {"eur", "euro", "€"}:
        return None
    url = node.get("url")
    try:
        parsed = urlsplit(url) if isinstance(url, str) else None
        if not parsed or len(url) > 1000 or parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password or any(c.isspace() for c in url):
            return None
    except ValueError:
        return None
    title, source, city = (node.get(key) for key in ("title", "source", "city"))
    if not all(isinstance(value, str) and value.strip() for value in (title, source, city)):
        return None
    cold, warm, rooms = (number(node.get(key)) for key in ("rent_price", "warm_rent_price", "rooms"))
    # Whitelist only display fields: no descriptions, images, addresses or model scores.
    return url, {
        "title": title[:250], "source_name": source[:120], "city": city[:120],
        "zipcode": str(node["zipcode"]).zfill(5) if type(node.get("zipcode")) is int and 0 <= node["zipcode"] <= 99999 else "",
        "cold_rent": cold, "warm_rent": warm, "rooms": rooms, "living_area": number(node.get("square_meter")),
        # Portals often leave equipment out, so only a confirmed feature counts.
        "balcony": node.get("has_balcony") is True or None, "fitted_kitchen": node.get("has_kitchen") is True or None,
        "elevator": node.get("has_elevator") is True or None,
        "holiday": node.get("use_as_holiday_property") is True,
        "listed_at": online_since(node.get("uptime_date")),
    }


def refresh_plan(now):
    """Return (due, full): a complete run twice a month, new offers about once a day."""
    runs = HousingLakeRefresh.objects
    last = runs.order_by("-started_at").first()
    last_full = runs.filter(full=True).order_by("-started_at").first()
    complete = runs.filter(full=True, complete=True).order_by("-started_at").first()
    full_at = complete.started_at + FULL_EVERY if complete else now
    if last_full and not last_full.complete:
        full_at = max(full_at, last_full.started_at + FULL_RETRY)
    pages = complete.requests if complete else 1
    status = search_status()
    remaining = status["remaining"]
    full = full_at <= now and remaining >= pages
    if not status["enabled"] or remaining <= 0:
        return False, full
    if last is None:
        return True, full
    if not last.requests:  # Failed or interrupted.
        return last.started_at + RETRY_AFTER_FAILURE <= now, full
    if full:
        return True, True
    # Spread what is left over the month and keep enough for the next complete run.
    today = timezone.localdate()
    days_left = monthrange(today.year, today.month)[1] - today.day + 1
    spare = remaining - (pages if full_at < now + timedelta(days=days_left) else 0)
    if spare <= 0:
        return False, False
    return last.started_at + max(DAILY, timedelta(days=days_left) / spare) <= now, False


def refresh_lake_offers():
    """Read new offers or, when due, all of them. Only a complete full run removes offers."""
    now = timezone.now()
    runs = HousingLakeRefresh.objects
    if runs.filter(finished_at=None, started_at__gt=now - timedelta(seconds=60)).exists():
        raise SearchError("Die Liste wird gerade aktualisiert. Bitte warte kurz.", "cooldown", 429, 30)
    full = refresh_plan(now)[1]
    since = None
    if not full:
        last = runs.filter(requests__gt=0).order_by("-started_at").first()
        since = (last.started_at if last else now) - OVERLAP
    reserve_request()
    refresh = runs.create(started_at=now, full=full)
    deadline = time.monotonic() + REFRESH_SECONDS
    found = {}
    requests = received = 0
    failure = None
    complete = False
    try:
        for page in range(1, (FULL_PAGES if full else NEW_PAGES) + 1):
            if page > 1:
                if time.monotonic() > deadline:
                    break
                time.sleep(REQUEST_GAP_SECONDS + 0.1)
                reserve_request()
            requests = page
            edges = fetch_page(page, since)
            received += len(edges)
            found.update(entry for edge in edges if (entry := normalize_listing(edge)))
            if len(edges) < PAGE_SIZE:
                complete = True
                break
    except SearchError as error:
        failure = error
    # A quiet day without new offers is fine; an empty answer for the whole lake is a fault.
    if not found and (failure or full or received):
        refresh.finished_at = timezone.now()
        refresh.save()
        raise failure or SearchError("Der Anbieter hat keine lesbaren Wohnungen geliefert. Die bisherige Liste bleibt erhalten.", "provider_unavailable", 502)
    with transaction.atomic():
        known = {offer.url: offer for offer in HousingLakeOffer.objects.filter(url__in=list(found))}
        for url, offer in known.items():
            offer.data, offer.last_seen = found[url], now
        HousingLakeOffer.objects.bulk_update(known.values(), ["data", "last_seen"], batch_size=100)
        HousingLakeOffer.objects.bulk_create(
            [HousingLakeOffer(url=url, data=data, first_seen=now, last_seen=now) for url, data in found.items() if url not in known],
            batch_size=100,
        )
        # Without a complete full run, only drop what has not been confirmed for two of them.
        HousingLakeOffer.objects.filter(last_seen__lt=now if full and complete else now - 2 * FULL_EVERY).delete()
        refresh.finished_at, refresh.requests, refresh.complete = timezone.now(), requests, complete
        refresh.save()
        runs.filter(started_at__lt=now - timedelta(days=90)).delete()


def offer_kind(data):
    title = data["title"].casefold()
    for name, pattern in OFFER_KINDS:
        if pattern.search(title):
            return name
    return "Ferienwohnung" if data.get("holiday") else ""


def lake_town(data):
    """Town by postcode plus the district that some portals add to the name."""
    town = LAKE_TOWNS.get(int(data["zipcode"])) if data["zipcode"] else None
    if not town or data["city"].startswith("Hagnau"):
        return data["city"].removesuffix(" am Bodensee"), ""
    rest = data["city"].removeprefix(town).strip()
    district = rest if rest != data["city"] and not rest.startswith(("(", "am ")) else ""
    return town, district


def portal(data):
    return PORTALS.get(data["source_name"], data["source_name"])


def lake_results(now):
    """The same flat is often advertised on several portals: show the newest advert once."""
    groups = {}
    for offer in HousingLakeOffer.objects.all():
        data = offer.data
        listed_at = data.get("listed_at") or offer.first_seen.isoformat()
        signature = (" ".join(data["title"].casefold().split()), data["living_area"], data["rooms"], data["zipcode"])
        groups.setdefault(signature, []).append((parse_datetime(listed_at), offer))
    results = []
    for adverts in groups.values():
        adverts.sort(key=lambda advert: (advert[0], advert[1].pk), reverse=True)
        listed_at, offer = adverts[0]
        data = offer.data
        town, district = lake_town(data)
        also = {portal(advert.data): advert.url for _, advert in adverts[1:] if advert.data["source_name"] != data["source_name"]}
        results.append({
            **{key: value for key, value in data.items() if key not in {"holiday", "listed_at"}},
            "id": f"lake-{offer.pk}", "original_url": offer.url, "source_name": portal(data), "city": town, "district": district,
            # An advert is as old as its first copy.
            "status": "new" if adverts[-1][0] > now - NEW_FOR else "listed",
            "listing_kind": "individual_offer", "import_method": "somantic", "is_demo": False, "is_verified": False,
            "offer_kind": offer_kind(data), "temporary": bool(TEMPORARY.search(data["title"].casefold())),
            "also_on": [{"source_name": name, "url": url} for name, url in also.items()],
            "published_at": listed_at.isoformat(), "last_verified_at": offer.last_seen.isoformat(),
        })
    return sorted(results, key=lambda result: result["published_at"], reverse=True)


def lake_state():
    now = timezone.now()
    runs = HousingLakeRefresh.objects.filter(requests__gt=0).order_by("-started_at")
    last = runs.first()
    results = lake_results(now)
    return {
        **search_status(), "owner": True, "results": results, "count": len(results),
        "updated_at": last.finished_at.isoformat() if last else None,
        # The list is only as complete as its last full run.
        "complete": runs.filter(full=True, complete=True).exists(),
        "due": refresh_plan(now)[0],
    }


@require_GET
def housing_lake_offers(request):
    user = housing_authenticated_user(request)
    if not user:
        return private_json({"detail": "Bitte melde dich an."}, 401)
    if not user.is_superuser:
        return private_json({"owner": False, "results": []})
    return private_json(lake_state())


@csrf_exempt
@require_POST
def housing_lake_refresh(request):
    user = housing_authenticated_user(request)
    if not user:
        return private_json({"detail": "Bitte melde dich an."}, 401)
    if not user.is_superuser:
        return private_json({"detail": "Nur der Betreiber kann die Liste aktualisieren."}, 403)
    try:
        if not search_status()["enabled"]:
            raise SearchError("Die Wohnungsquelle ist noch nicht eingerichtet.", "not_configured")
        refresh_lake_offers()
        return private_json(lake_state())
    except SearchError as error:
        response = private_json({"detail": str(error), "code": error.code, "remaining": search_status()["remaining"]}, error.status)
        if error.retry_after:
            response["Retry-After"] = str(error.retry_after)
        return response
