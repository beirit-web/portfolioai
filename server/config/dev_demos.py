"""Optional public demo destinations for the local development server."""

import json
from pathlib import Path


def language_services_destination(
    configured: str | None, *, development_server: bool, runtime_file: Path
) -> str:
    # Explicit configuration wins, including an empty value to disable the link.
    if configured is not None:
        return configured.strip()
    if not development_server:
        return ""
    try:
        destinations = json.loads(runtime_file.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return ""
    except (OSError, ValueError) as exc:
        raise RuntimeError(f"Cannot read local demo links from {runtime_file}") from exc
    if not isinstance(destinations, dict) or not isinstance(
        destinations.get("language_services", ""), str
    ):
        raise RuntimeError("Local demo links must contain a string language_services URL")
    # The redirect view validates HTTPS and rejects credentials and parameters.
    return destinations.get("language_services", "").strip()
