"""Codes für die Zwei-Faktor-Anmeldung nach TOTP (RFC 6238), ohne Datenbank.

Gemeinsam für die Sprachdienstleistungs-Seite und das Portfolio. HMAC-SHA1,
30-Sekunden-Schritte, sechs Stellen; eine Abweichung von einem Schritt wird für
ungenaue Uhren toleriert. Notfallcodes werden nur als Hash gespeichert.
"""

import base64
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote, urlencode

SCHRITT = 30
STELLEN = 6
TOLERANZ = 1
ANZAHL_NOTFALLCODES = 8
_ZEICHEN = "abcdefghjkmnpqrstuvwxyz23456789"  # ohne leicht verwechselbare Zeichen


def neues_geheimnis():
    """160 Bit Zufall als Base32, wie es Authenticator-Apps erwarten."""
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")


def _schluesselbytes(geheimnis):
    text = geheimnis.strip().replace(" ", "").upper()
    return base64.b32decode(text + "=" * (-len(text) % 8))


def code_fuer(geheimnis, schritt):
    digest = hmac.new(_schluesselbytes(geheimnis), struct.pack(">Q", schritt), hashlib.sha1).digest()
    versatz = digest[-1] & 0x0F
    zahl = struct.unpack(">I", digest[versatz:versatz + 4])[0] & 0x7FFFFFFF
    return str(zahl % 10 ** STELLEN).zfill(STELLEN)


def aktueller_schritt(jetzt=None):
    return int((time.time() if jetzt is None else jetzt) // SCHRITT)


def passender_schritt(geheimnis, eingabe, jetzt=None):
    """Der Zeitschritt, zu dem der Code passt, sonst None."""
    eingabe = "".join((eingabe or "").split())
    if len(eingabe) != STELLEN or not eingabe.isdigit():
        return None
    mitte = aktueller_schritt(jetzt)
    for schritt in range(mitte - TOLERANZ, mitte + TOLERANZ + 1):
        if hmac.compare_digest(code_fuer(geheimnis, schritt), eingabe):
            return schritt
    return None


def einrichtungslink(geheimnis, kontoname, aussteller):
    """otpauth-Link: auf dem Handy angetippt, öffnet er die Authenticator-App."""
    bezeichnung = quote(f"{aussteller}:{kontoname}")
    abfrage = urlencode({"secret": geheimnis, "issuer": aussteller, "algorithm": "SHA1",
                         "digits": STELLEN, "period": SCHRITT})
    return f"otpauth://totp/{bezeichnung}?{abfrage}"


def lesbarer_schluessel(geheimnis):
    """Der Schlüssel in Vierergruppen, zum Abtippen."""
    return " ".join(geheimnis[i:i + 4] for i in range(0, len(geheimnis), 4))


def notfallcode_hash(code):
    return hashlib.sha256(code.replace("-", "").strip().casefold().encode()).hexdigest()


def neue_notfallcodes():
    """Gibt (Codes im Klartext, ihre Hashes) zurück; nur die Hashes werden gespeichert."""
    codes = []
    for _ in range(ANZAHL_NOTFALLCODES):
        roh = "".join(secrets.choice(_ZEICHEN) for _ in range(8))
        codes.append(f"{roh[:4]}-{roh[4:]}")
    return codes, [notfallcode_hash(code) for code in codes]
