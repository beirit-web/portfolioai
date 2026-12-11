"""Serve the language-services preparation pages on loopback only."""

import argparse
from http import HTTPStatus
from pathlib import Path
from socketserver import ThreadingMixIn
import sys
from wsgiref.simple_server import WSGIServer, make_server


REPOSITORY = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPOSITORY / "server"))
from service_preparation.site import PreparationSite, SECURITY_HEADERS


class PreviewServer(ThreadingMixIn, WSGIServer):
    daemon_threads = True


def preview_application(site, origin="http://127.0.0.1:8766"):
    def application(environ, start_response):
        result = site.response(environ.get("PATH_INFO", "/"), environ["REQUEST_METHOD"], environ.get("QUERY_STRING", ""), origin=origin)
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
