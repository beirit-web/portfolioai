"""Configure IONOS mail on beirit-digital using a hidden terminal password."""

import argparse
import getpass
import json
import resource
import shutil
import smtplib
import ssl
import subprocess
import sys
import warnings
from pathlib import Path


APP = "beirit-digital"


def configure(fly, sender, recipient, password, report):
    # Check credentials before changing the running app. Never print provider
    # responses: they can contain account details.
    report("checking_credentials")
    try:
        with smtplib.SMTP_SSL("smtp.ionos.de", 465, timeout=15,
                              context=ssl.create_default_context()) as smtp:
            smtp.login(sender, password)
    except (OSError, smtplib.SMTPException) as error:
        if isinstance(error, smtplib.SMTPAuthenticationError):
            print("IONOS hat die SMTP-Anmeldung abgelehnt. Das Passwort des E-Mail-Postfachs verwenden,\n"
                  "nicht das IONOS-Kundenkonto- oder Gmail-Passwort. Eine reine Weiterleitung hat keinen SMTP-Zugang.")
        elif isinstance(error, ssl.SSLCertVerificationError):
            print("Das TLS-Zertifikat konnte nicht geprüft werden. Systemzeit und Zertifikate prüfen.")
        elif isinstance(error, (TimeoutError, ConnectionError)):
            print("Verbindung zu IONOS fehlgeschlagen oder Zeitüberschreitung. Netzwerk und SMTP-Port 465 prüfen.")
        else:
            print("SMTP-Verbindung fehlgeschlagen. Netzwerk und IONOS-Verfügbarkeit prüfen.")
        code = getattr(error, "smtp_code", None)
        status = f", SMTP {code}" if type(code) is int and 100 <= code <= 599 else ""
        print(f"Fehlerart: {type(error).__name__}{status}. Fly wurde nicht geändert.")
        return 1

    values = {
        "ACCOUNT_EMAIL_DELIVERY_ENABLED": "True",
        "LOCAL_ACCOUNT_ACTIVATION_ENABLED": "False",
        "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
        "EMAIL_HOST": "smtp.ionos.de",
        "EMAIL_PORT": "465",
        "EMAIL_USE_SSL": "True",
        "EMAIL_USE_TLS": "False",
        "EMAIL_SSL_SKIP_VERIFY": "False",
        "EMAIL_TIMEOUT": "10",
        "EMAIL_HOST_USER": sender,
        "DEFAULT_FROM_EMAIL": sender,
        "CONTACT_EMAIL": recipient,
    }
    report("activating")
    print("SMTP-Anmeldung erfolgreich. Mail-Secrets werden gemeinsam auf Fly aktiviert.", flush=True)
    # NAME=- reads the exact password from a pipe, with no dotenv escaping and
    # no password in argv, shell history, environment files or our status file.
    result = subprocess.run(
        [fly, "secrets", "set", "--app", APP,
         *[f"{key}={value}" for key, value in values.items()], "EMAIL_HOST_PASSWORD=-"],
        input=password, text=True, check=False,
    )
    if result.returncode:
        print("Fly-Aktivierung fehlgeschlagen. Secrets können bereits gespeichert sein; App-Status prüfen.")
        return 1
    report("checking_fly")
    checked = subprocess.run(
        [fly, "ssh", "console", "--app", APP, "--command",
         "python /code/manage.py check_release --connect-mail"], check=False,
    )
    if checked.returncode:
        print("Secrets wurden aktiviert, aber die Prüfung auf Fly ist fehlgeschlagen.")
        return 1
    print("Mailversand auf Fly aktiviert; SMTP-Verbindung erfolgreich geprüft.\n"
          "Es wurde keine Testmail gesendet. Die Zustellung über das Kontaktformular noch prüfen.")
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--recipient", required=True, help="Empfänger des Kontaktformulars")
    parser.add_argument("--sender", help="Sendefähiges IONOS-Postfach; Standard: Empfänger")
    parser.add_argument("--status-file", type=Path, help="Optional: ausschließlich nicht vertraulicher Fortschrittsstatus")
    parser.add_argument("--hold", action="store_true", help="Terminal nach Abschluss offen halten")
    args = parser.parse_args()
    if not sys.stdin.isatty() or not sys.stdout.isatty():
        parser.error("Bitte in einem eigenen interaktiven Terminal starten.")
    sender = args.sender or args.recipient
    for address in (sender, args.recipient):
        if address.count("@") != 1 or any(c.isspace() or ord(c) < 32 for c in address):
            parser.error("Eine vollständige Postfachadresse ist erforderlich.")
    fly = shutil.which("flyctl") or str(Path.home() / ".fly/bin/flyctl")
    if not Path(fly).is_file():
        parser.error("flyctl fehlt. Bitte zuerst Fly CLI einrichten und anmelden.")
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))

    def report(phase):
        if args.status_file:
            args.status_file.write_text(json.dumps({"phase": phase}) + "\n")

    print(f"Kontaktformular: {APP}\nIONOS-Postfach: {sender}\nEmpfänger: {args.recipient}\n"
          "Nach erfolgreicher Anmeldung wird die bestehende Fly-App mit den Mail-Secrets neu gestartet.\n"
          "Passwort bleibt verdeckt und wird nicht in Dateien gespeichert. Abbrechen: Strg+C.", flush=True)
    result = 1
    try:
        report("awaiting_password")
        with warnings.catch_warnings():
            warnings.simplefilter("error", getpass.GetPassWarning)
            password = getpass.getpass("IONOS-Postfach-Passwort (kein Gmail-Passwort): ")
        if not password or any(c in password for c in "\r\n\x00"):
            print("Kein gültiges Passwort eingegeben. Fly wurde nicht geändert.")
        else:
            result = configure(fly, sender, args.recipient, password, report)
            del password
    except (KeyboardInterrupt, EOFError):
        print("\nAbgebrochen. Falls die Aktivierung bereits lief, den Fly-App-Status prüfen.")
    except (OSError, getpass.GetPassWarning):
        print("Einrichtung fehlgeschlagen. Terminal, Netzwerk und Fly-Anmeldung prüfen.")
    report("complete" if result == 0 else "failed")
    if args.hold:
        try:
            input("Enter zum Schließen …")
        except (KeyboardInterrupt, EOFError):
            pass
    return result


if __name__ == "__main__":
    raise SystemExit(main())
