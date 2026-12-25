#!/usr/bin/env python3
"""Deploy one or both approved Fly apps: wait for GitHub, back up, deploy, verify.

Without --yes only the plan is shown. Addresses, the base image and the Fly
configuration stay in the ignored runtime directory, never in Git.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
import urllib.error
import urllib.request


ROOT = Path(__file__).resolve().parents[1]
REMOTE = "git@github.com:beirit-web/portfolioai.git"
SERVICE_SITE = "apps/sprachdienstleistungen-preparation"
# Pages that must answer, and public files that must match the deployed commit.
APPS = {
    "beirit-digital": {
        "pages": ["/", "/ueber-mich", "/kontakt", "/projekte", "/kompetenzen", "/impressum", "/datenschutz/",
                  "/shop/", "/botanic/", "/vertragsgenerator/", "/wohnungssuche/", "/deutschlive/"],
        "files": {"/static/css/impressum.css": "server/assets/css/impressum.css"},
    },
    "coachingservice": {
        "pages": ["/", "/impressum.html", "/datenschutz.html", "/infoblatt.html"],
        "files": {f"/{name}": f"{SERVICE_SITE}/{name}" for name in ("page.js", "snow.js", "styles.css", "service-calendar.js")},
    },
}


class DeployError(Exception):
    """A reason to stop that the user can act on."""


def run(*command, cwd=ROOT):
    result = subprocess.run(command, cwd=cwd, capture_output=True, text=True)
    if result.returncode:
        raise DeployError(f"{' '.join(command[:3])} fehlgeschlagen: {(result.stderr or result.stdout).strip()[-400:]}")
    return result.stdout.strip()


def read_settings(directory, apps):
    path = directory / "deploy.json"
    if not path.is_file():
        raise DeployError(f"Die lokale Datei {path} fehlt.")
    settings = json.loads(path.read_text())
    for app in apps:
        if not settings.get(app, {}).get("url"):
            raise DeployError(f"In {path} fehlt die Adresse von {app}.")
        config = directory / f"{app}.json"
        if not config.is_file() or json.loads(config.read_text()).get("app") != app:
            raise DeployError(f"{config} fehlt oder gehört zu einer anderen App.")
    if "coachingservice" in apps and "@sha256:" not in settings["coachingservice"].get("base_image", ""):
        raise DeployError(f"In {path} fehlt das feste Basis-Image von coachingservice.")
    return settings


def pushed_commit(revision):
    if run("git", "remote", "get-url", "--push", "origin") != REMOTE:
        raise DeployError("origin ist nicht das erlaubte Repository.")
    run("git", "fetch", "--quiet", "origin", "main")
    sha = run("git", "rev-parse", "--verify", f"{revision}^{{commit}}")
    if sha != run("git", "rev-parse", "origin/main"):
        raise DeployError(f"Commit {sha[:7]} ist nicht der neueste Stand auf GitHub.")
    return sha


def wait_for_ci(sha, timeout=2400, interval=20):
    """Return once the newest push run of this commit is green; stop otherwise."""
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        runs = json.loads(run("gh", "run", "list", "--commit", sha, "--event", "push", "--workflow", "beirit-ci.yml",
                              "--limit", "1", "--json", "status,conclusion,url"))
        if runs and runs[0]["status"] == "completed":
            if runs[0]["conclusion"] != "success":
                raise DeployError(f"GitHub ist nicht grün ({runs[0]['conclusion']}): {runs[0]['url']}")
            return
        time.sleep(interval)
    raise DeployError("GitHub wurde nicht rechtzeitig fertig.")


def export_commit(sha, destination):
    archive = destination.with_suffix(".tar")
    run("git", "archive", "--format=tar", "-o", str(archive), sha)
    shutil.unpack_archive(archive, destination, "tar", filter="data")
    archive.unlink()


def deploy_command(app, source, config, settings, context):
    command = ["flyctl", "deploy", ".", "-a", app, "--config", str(config), "--remote-only", "--yes"]
    if app == "coachingservice":
        return context, [*command, "--dockerfile", "Dockerfile",
                         "--build-arg", f"SERVICE_BASE_IMAGE={settings[app]['base_image']}"]
    return source, command


def snapshot(app):
    volumes = [volume for volume in json.loads(run("flyctl", "volumes", "list", "-a", app, "--json"))
               if volume["attached_machine_id"]]
    if not volumes:
        raise DeployError(f"{app}: Kein Datenspeicher gefunden, deshalb keine Sicherung.")
    for volume in volumes:
        run("flyctl", "volumes", "snapshots", "create", volume["id"], "-a", app)


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "deploy-check"})
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, b""
    except OSError:
        return 0, b""


def verify(app, url, source):
    """Return the problems of the live site; right after a start one retry is normal."""
    def problem(path, expected=None):
        for attempt in range(3):
            status, body = fetch(url + path)
            if status == 200 and (expected is None or body == expected):
                return None
            if attempt < 2:
                time.sleep(5)
        return f"{app}{path}: " + (f"Antwort {status}" if status != 200 else "Inhalt ist nicht der neue Stand")

    checks = [(path, None) for path in APPS[app]["pages"]]
    checks += [(path, (source / name).read_bytes()) for path, name in APPS[app]["files"].items()]
    with ThreadPoolExecutor(4) as pool:
        return [found for found in pool.map(lambda check: problem(*check), checks) if found]


def deploy(app, source, config, settings, context, log):
    """Back up and deploy one app; return its problems so the other app can finish."""
    try:
        snapshot(app)
        print(f"{app}: Daten gesichert, Deploy läuft …", flush=True)
        cwd, command = deploy_command(app, source, config, settings, context)
        with log.open("w") as output:
            code = subprocess.run(command, cwd=cwd, stdout=output, stderr=subprocess.STDOUT).returncode
        if code:
            return [f"{app}: Deploy fehlgeschlagen, siehe {log}"]
        if app == "coachingservice" and "Service image verified" not in log.read_text():
            return [f"{app}: Das Image wurde beim Bau nicht geprüft, siehe {log}"]
        release = json.loads(run("flyctl", "releases", "-a", app, "--json"))[0]
        if release["Status"] != "complete":
            return [f"{app}: Version {release['Version']} hat den Status {release['Status']}"]
        problems = verify(app, settings[app]["url"].rstrip("/"), source)
        if not problems:
            print(f"{app}: Version {release['Version']} ist online und geprüft.", flush=True)
        return problems
    except DeployError as error:
        return [f"{app}: {error}"]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apps", nargs="+", choices=sorted(APPS))
    parser.add_argument("--commit", default="HEAD")
    parser.add_argument("--config", type=Path, default=ROOT / "runtime/deploy", help="ignored local configuration")
    parser.add_argument("--yes", action="store_true", help="really deploy after explicit approval")
    args = parser.parse_args(argv)
    apps = list(dict.fromkeys(args.apps))
    try:
        directory = args.config.resolve()
        settings = read_settings(directory, apps)
        sha = pushed_commit(args.commit)
        print(f"Commit {sha[:7]} → {', '.join(apps)}", flush=True)
        if not args.yes:
            print("Nur der Plan: GitHub abwarten, Daten sichern, deployen, live prüfen. Mit --yes wird es ausgeführt.")
            return 0
        run("flyctl", "auth", "whoami")
        print("Warte auf GitHub …", flush=True)
        wait_for_ci(sha)
        logs = ROOT / "runtime/deploy-logs"
        logs.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(prefix="beirit-deploy-") as temporary:
            source, context = Path(temporary, "source"), Path(temporary, "service")
            export_commit(sha, source)
            if "coachingservice" in apps:
                run(sys.executable, str(source / "scripts/prepare_service_preparation_context.py"), str(context))
            with ThreadPoolExecutor(len(apps)) as pool:
                results = pool.map(lambda app: deploy(app, source, directory / f"{app}.json", settings, context,
                                                      logs / f"{app}-{sha[:7]}.log"), apps)
                problems = [problem for result in results for problem in result]
        if problems:
            raise DeployError("\n".join(problems))
    except DeployError as error:
        print(f"Gestoppt: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
