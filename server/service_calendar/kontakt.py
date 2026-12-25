"""Telefon und E-Mail einer Terminanfrage als Links, die man am Handy antippen kann."""

import re

from django.utils.html import format_html


def telefon_ziel(nummer):
    """Die Nummer für „tel:“: nur Ziffern, ein führendes Plus bleibt. Leer, wenn keine Ziffer darin steht.

    Bei internationalen Nummern fällt eine eingeklammerte Null weg („+49 (0)30“ wird „+4930“),
    sonst käme der Anruf nicht an."""
    nummer = (nummer or "").strip()
    gewaehlt = re.sub(r"\(\s*0\s*\)", "", nummer) if nummer.startswith("+") else nummer
    ziffern = re.sub(r"\D", "", gewaehlt)
    if not ziffern:
        return ""
    return ("+" if nummer.startswith("+") else "") + ziffern


def telefon_link(nummer):
    ziel = telefon_ziel(nummer)
    if not ziel:
        return nummer or "-"
    return format_html('<a href="tel:{}">{}</a>', ziel, nummer)


def email_link(adresse):
    if not adresse:
        return "-"
    return format_html('<a href="mailto:{}">{}</a>', adresse, adresse)
