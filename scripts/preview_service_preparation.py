"""Serve the language-services preparation pages on loopback only."""

import argparse
from http import HTTPStatus
import json
from pathlib import Path
from socketserver import ThreadingMixIn
import sys
from urllib.parse import parse_qs
from wsgiref.simple_server import WSGIServer, make_server


REPOSITORY = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPOSITORY / "server"))
from service_calendar.public import month_dates
from service_preparation.site import CALENDAR_REQUEST, PreparationSite, SECURITY_HEADERS


class PreviewServer(ThreadingMixIn, WSGIServer):
    daemon_threads = True


def sample_availability(query):
    """Fictional times; the deployed site gets them from its calendar administration."""
    headers = {**SECURITY_HEADERS, "Content-Type": "application/json"}
    month = parse_qs(query).get("month", [""])[0]
    try:
        dates = month_dates(month)
    except ValueError:
        return 400, headers, b'{"error": "invalid_month"}'
    free = [["09:00", None]]
    times = (free, [["11:15", None]], free, [["09:00", "11:00"], ["14:40", None]], [["09:00", "13:00"]], [], [])
    days = {day.isoformat(): times[day.weekday()] for day in dates}
    return 200, headers, json.dumps({"month": month, "days": days}).encode()


def sample_request(environ):
    """Accept a well-formed request without storing or sending anything."""
    headers = {**SECURITY_HEADERS, "Content-Type": "application/json"}
    try:
        size = int(environ.get("CONTENT_LENGTH") or 0)
        data = json.loads(environ["wsgi.input"].read(min(size, 8192)) or b"null")
    except ValueError:
        data = None
    if not isinstance(data, dict):
        return 400, headers, b'{"error": "format"}'
    errors = {key: "required" for key in ("date", "time", "name", "email", "format", "message") if not data.get(key)}
    if data.get("privacy") is not True:
        errors["privacy"] = "required"
    if errors:
        return 400, headers, json.dumps({"errors": errors}).encode()
    return 201, headers, b'{"ok": true}'


def preview_application(site, origin="http://127.0.0.1:8766"):
    def application(environ, start_response):
        result = site.response(environ.get("PATH_INFO", "/"), environ["REQUEST_METHOD"], environ.get("QUERY_STRING", ""), origin=origin)
        if result is None and environ["REQUEST_METHOD"] == "GET" and environ.get("PATH_INFO") == "/api/calendar-availability/":
            result = sample_availability(environ.get("QUERY_STRING", ""))
        if environ["REQUEST_METHOD"] == "POST" and environ.get("PATH_INFO") == CALENDAR_REQUEST:
            result = sample_request(environ)
        status, headers, body = result or (404, {**SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8"}, b"Not found")
        start_response(f"{status} {HTTPStatus(status).phrase}", list(headers.items()))
        return [b"" if environ["REQUEST_METHOD"] == "HEAD" else body]
    return application


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8766)
    args = parser.parse_args()
    if not 1024 <= args.port <= 65535:
        parser.error("Choose a port between 1024 and 65535.")
    site = PreparationSite(REPOSITORY / "apps/sprachdienstleistungen-preparation")
    with make_server("127.0.0.1", args.port, preview_application(site, f"http://127.0.0.1:{args.port}"), server_class=PreviewServer) as server:
        print(f"Private Vorschau: http://127.0.0.1:{args.port}/", flush=True)
        print("Nur auf diesem Computer erreichbar. Beenden mit Strg+C.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
