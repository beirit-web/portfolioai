"""Admin-Seiten der Zwei-Faktor-Anmeldung: Einrichten am Handy und Code-Prüfung nach dem Passwort.

Die Zwei-Faktor-Anmeldung ist freiwillig; wer sie einschaltet, braucht danach bei
jeder Anmeldung einen Code. Die Seiten selbst stehen in zweifaktor_basis.py.
"""

from .zweifaktor import ablauf
from .zweifaktor_basis import ZweiFaktorAdminBasis


class ZweiFaktorAdmin(ZweiFaktorAdminBasis):
    ablauf = ablauf
