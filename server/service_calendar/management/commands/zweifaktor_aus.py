"""Notschalter: python manage.py zweifaktor_aus <benutzername>"""

from service_calendar.zweifaktor import ablauf
from service_calendar.zweifaktor_basis import ausschalten_befehl

Command = ausschalten_befehl(ablauf)
