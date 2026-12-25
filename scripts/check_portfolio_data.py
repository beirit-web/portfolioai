#!/usr/bin/env python3
"""Check the public source tree without printing secret or personal values."""

import argparse
import ast
import os
from pathlib import Path
import re
import subprocess
import sys


ROOT = Path(__file__).resolve().parent.parent
EMAIL_PATTERN = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
RULES = {
    "private key": re.compile(r"-----BEGIN (?:(?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY|PGP PRIVATE KEY BLOCK)-----"),
    "access token": re.compile(r"(?:gh[pousr]_|github_pat_|AKIA|ASIA|sk_live_|rk_live_|sk-proj-|whsec_|AIza)[A-Za-z0-9_-]{12,}"),
    "former hosting domain": re.compile(r"(?:[a-z0-9-]+\.fly\.dev|(?:beirit|eugensdigivision)\.(?:digital|de))", re.I),
    "former local path": re.compile(r"/home/(?:enbt\w*|eugen)(?:/|\b)", re.I),
    "infrastructure identifier": re.compile(r"\bvol_(?!example)[a-z0-9]{8,}\b|\bdeployment-(?!EXAMPLE)[A-Z0-9]{15,}\b"),
}
PRIVATE_SUFFIXES = {
    ".db", ".sqlite", ".sqlite3", ".sql", ".dump", ".partial",
    ".pem", ".key", ".p12", ".pfx", ".bundle", ".zip", ".tar", ".gz", ".tgz", ".7z",
    ".bak", ".backup", ".log",
}
PRIVATE_DIRECTORIES = {
    ".git", ".git-archive", ".ssh", ".aws", ".fly", ".codex", ".agents",
    ".venv", "venv", "node_modules", "__pycache__", ".backup", "backups",
    "db_backups", "secrets", "private", "client-data", "data", "media", "runtime",
    "staticfiles", "botanic-cache", "test-results", "playwright-report", ".auth", "screenshots",
}
PRIVATE_NAMES = {".npmrc", ".pypirc", ".netrc", "credentials.json", ".envrc"}
DATABASE_SIDECAR = re.compile(r"\.(?:db|sqlite|sqlite3)-", re.I)
SSH_KEY_NAME = re.compile(r"id_(?:rsa|ed25519|ecdsa)(?:\..*)?|.*_rsa(?:\.pub)?", re.I)
ENV_CREDENTIAL = re.compile(
    r"(?:PASSWORD|PASSPHRASE|SECRET(?:_KEY)?|API_KEY|CLIENT_ID|WEBHOOK_ID|(?:^|_)TOKEN)$",
    re.I,
)
ENV_PLACEHOLDER = re.compile(r"(?:fake-|demo-|example-|replace-|change-me(?:$|-)|\$\{[A-Z_][A-Z0-9_]*\})", re.I)
READ_TEMPLATE = object()


def sample_env_findings(path, text, *, compare_template=True, template_data=READ_TEMPLATE):
    """Only publish matching fictional env samples; never print their values."""
    findings = []
    if path.name == ".env" and compare_template:
        if template_data is READ_TEMPLATE:
            template = path.with_name(".env.example")
            template_data = template.read_bytes() if template.is_file() else None
        if text.encode("utf-8") != template_data:
            findings.append("public .env does not match its sample template")
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.removeprefix("export ").strip()
        value = value.strip().strip("\"'")
        if ENV_CREDENTIAL.search(key) and value and not ENV_PLACEHOLDER.match(value):
            findings.append(f"{key}: credential must be empty or an explicit fake placeholder")
        for match in EMAIL_PATTERN.finditer(value):
            domain = match.group().rsplit("@", 1)[1].lower()
            if not any(domain == suffix or domain.endswith("." + suffix) for suffix in
                       ("example.com", "example.net", "example.org", "example.invalid")):
                findings.append(f"{key}: use a fictional email domain")
    return findings


def private_path(name):
    path = Path(name)
    return (
        any(part.lower() in PRIVATE_DIRECTORIES for part in path.parts[:-1])
        or path.suffix.lower() in PRIVATE_SUFFIXES
        or path.name.lower() in PRIVATE_NAMES
        or bool(DATABASE_SIDECAR.search(path.name))
        or bool(SSH_KEY_NAME.fullmatch(path.name))
        or (path.name.startswith(".env") and path.name not in {".env", ".env.example"})
    )


def public_email_findings(path, text):
    """Keep portfolio contacts fictional while preserving third-party notices."""
    filename = path.name.lower()
    if ("licenses" in path.parts or filename.startswith("license")
            or "-license" in filename or filename == "third_party_licenses.md"
            or filename.endswith("-ofl.txt")):
        return []
    for match in EMAIL_PATTERN.finditer(text):
        address = match.group()
        domain = address.rsplit("@", 1)[1].lower()
        # Git's SSH transport syntax is not an email address.
        if domain == "github.com" and address.startswith("git@") and text[match.end():].startswith(":"):
            continue
        # "\t@title.setter" in bundled Python source is a tab before a decorator, not an address.
        if address[0] in "ntr" and address[1] == "@" and text[match.start() - 1:match.start()] == "\\":
            continue
        if domain in {"example.com", "example.net", "example.org"} or any(
            domain.endswith("." + suffix)
            for suffix in ("example.com", "example.net", "example.org", "invalid", "test", "example")
        ):
            continue
        return ["nonfictional email address outside a license notice"]
    return []


def source_files(root=ROOT):
    output = subprocess.check_output(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"], cwd=root
    )
    return sorted(set(name for name in output.decode().split("\0") if name))


def content_findings(name, data, *, template_data=READ_TEMPLATE):
    """Inspect bytes from a worktree, index or historical blob without echoing values."""
    if private_path(name):
        return ["private runtime file"]
    if b"\0" in data:
        return []
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        return []
    path = Path(name)
    public_env = path.name in {".env", ".env.example"}
    findings = sample_env_findings(path, text, template_data=template_data) if public_env else []
    if not public_env:
        findings.extend(public_email_findings(path, text))
    if name.endswith("pages/migrations/0006_load_january2026_appointments.py"):
        allowed = {
            "username": {"Erika Beispiel", "Max Mustermann"},
            "location": {"Musterstadt", "Beispielstadt"},
            "note": {"Fiktiver Termin, Musterstraße 1.", "Fiktive Besprechung für die Portfolio-Demo."},
        }
        try:
            nodes = ast.walk(ast.parse(text))
            for node in nodes:
                if not isinstance(node, ast.Dict):
                    continue
                for key, value in zip(node.keys, node.values):
                    if isinstance(key, ast.Constant) and key.value in allowed:
                        if not isinstance(value, ast.Constant) or value.value not in allowed[key.value]:
                            findings.append("nonfictional appointment fixture")
        except SyntaxError:
            findings.append("invalid appointment fixture")
    checked = text if public_env else EMAIL_PATTERN.sub("email@example.invalid", text)
    findings.extend(label for label, pattern in RULES.items() if pattern.search(checked))
    return findings


def check_public_files(root=ROOT, *, staged=False):
    """Check the complete index, including ignored files added with git add -f."""
    failures = []
    inspected = 0
    entries = {}
    if staged:
        raw = subprocess.check_output(["git", "ls-files", "--stage", "-z"], cwd=root)
        for record in raw.decode().split("\0"):
            if not record:
                continue
            metadata, name = record.split("\t", 1)
            mode, oid, stage = metadata.split()
            if stage != "0":
                failures.append((name, "unresolved index conflict"))
            entries[name] = (mode, oid)

    def read(name):
        if staged:
            if name not in entries or entries[name][0] not in {"100644", "100755"}:
                return None
            return subprocess.check_output(["git", "cat-file", "blob", entries[name][1]], cwd=root)
        path = root / name
        return path.read_bytes() if path.is_file() and not path.is_symlink() else None

    for name in sorted(entries) if staged else source_files(root):
        path = root / name
        if private_path(name):
            failures.append((name, "private runtime file"))
            continue
        if (staged and entries[name][0] not in {"100644", "100755"}) or (not staged and path.is_symlink()):
            failures.append((name, "unsupported link or submodule"))
            continue
        if not staged and not path.is_file():
            continue
        data = read(name)
        template = read(str(Path(name).with_name(".env.example"))) if path.name == ".env" else None
        failures.extend((name, label) for label in content_findings(name, data, template_data=template))
        inspected += 1
    return failures, inspected


def check_local_env(root=ROOT):
    failures = []
    inspected = 0
    for directory, children, files in os.walk(root):
        children[:] = [name for name in children if name not in {".git", "node_modules", ".venv", "venv", "__pycache__"}]
        for name in files:
            if name != ".env" and not name.startswith(".env."):
                continue
            path = Path(directory) / name
            relative = str(path.relative_to(root))
            if path.is_symlink():
                failures.append((relative, "environment file must not be a symlink"))
                continue
            try:
                text = path.read_bytes().decode("utf-8")
            except UnicodeDecodeError:
                failures.append((relative, "environment file must be UTF-8 text"))
                continue
            failures.extend((relative, label) for label in sample_env_findings(path, text, compare_template=False))
            failures.extend((relative, label) for label in ("private key", "access token") if RULES[label].search(text))
            inspected += 1
    return failures, inspected


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--staged", action="store_true", help="Check the complete Git index instead of working files.")
    mode.add_argument("--local-env", action="store_true", help="Check fictional values in local env files, including ignored archives.")
    args = parser.parse_args(argv)
    failures, inspected = check_local_env() if args.local_env else check_public_files(staged=args.staged)
    for name, label in failures:
        print(f"FAIL {name}: {label}", file=sys.stderr)
    if failures:
        return 1
    scope = "local env" if args.local_env else "index" if args.staged else "worktree"
    print(f"Portfolio data check passed ({inspected} files; {scope}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
