# DeutschLive

Die aktive TypeScript-/React-Oberfläche für Sprachlernen, Quiz und
lokale Audioaufnahmen liegt in diesem Ordner. Ihr einziges Backend ist die Django-App
[server/lessons/](../../server/lessons/) im gemeinsamen Portfolio-Server.

Die Oberfläche läuft mit React selbst, ohne Preact. Die
Startseite gehört zum Einstiegsmodul, während Lern-, Quiz-, Dashboard- und Schreib-
Stile mit ihren jeweiligen Seiten geladen werden. Gemeinsame
Tokens und Basisstile liegen in `src/styles/main.css`.

Die Oberfläche unterstützt Deutsch, Russisch und Ukrainisch (`de`, `ru`, `uk`).
Der Sprachschalter speichert die Auswahl im Browser und bei angemeldeten Nutzern
im Lernprofil. Ein Cookie hält die serverseitigen Seitentitel und Metadaten beim
Neuladen in derselben Sprache. Die vollständigen Oberflächenwörterbücher liegen
unter `src/i18n/`; vorhandene Lerninhalte behalten ihre ausgewiesene Inhaltssprache.

Die eigenen Motive unter `src/assets/illustrations/` bleiben SVGs und werden mit
festen Abmessungen als dekorative Bilder eingebunden. Die Startseitenabschnitte
isolieren Layout und Stile, ohne Inhalte außerhalb des sichtbaren Bereichs zu
überspringen. Überschriften und Bedienelemente bleiben dadurch von Anfang an im
Zugänglichkeitsbaum. Die Browserprüfungen decken Scrollen, Tastaturbedienung und
200 Prozent Textgröße auf Deutsch, Russisch und Ukrainisch ab.

Die [Responsivitätsprüfung](../../frontend/tests/browser/deutschlive-responsive.spec.ts)
prüft alle App-Routen an 15 Bildschirmbreiten zwischen 320 und 2560 Pixeln,
einschließlich der Übergänge an den Layout-Breakpoints. Zusätzlich prüft sie
200 Prozent Schriftgröße bei 320, 768 und 1280 Pixeln sowie die angemeldeten
Konto-, Lernübersichts- und Einstellungsansichten mit fiktiven Beispieldaten.
Sie kontrolliert auch die Navigation; absichtlich lokal scrollbare Listen
dürfen scrollen, die Seite selbst darf keine Inhalte seitlich abschneiden.

Nach einem aktuellen Build lässt sich dieser Bereich einzeln ausführen:

```bash
npm --prefix frontend run test:browser -- deutschlive-responsive.spec.ts --project=desktop
```

Die unveränderte [React-Lizenz](public/react-LICENSE.txt) gilt wortgleich für `react`, `react-dom` und `scheduler` und wird mit ausgeliefert.

Installation, Builds und Start stehen in der [Hauptanleitung](../../README.md#lokal-starten),
der technische Aufbau und die Ausgabeordner in der
[Architektur](../../docs/architecture.md#vom-quellcode-zur-ausgelieferten-seite).

Einstieg: `http://127.0.0.1:8000/deutschlive/`. Eigene Audioaufnahmen bleiben im Browser;
der bisherige Download-Einstieg `/deutschlive/recordings-archiv` bleibt bestehen.
Die frühere Vokabelbox unter `/vokabelbox/` leitet auf die Seite „Meine Wörter“ (`/deutschlive/words`) weiter.

Neue Konten werden erst nach Bestätigung der E-Mail-Adresse freigeschaltet, auch
im Entwicklungsmodus. Bestätigungslinks und Passwortwiederherstellung verwenden
die gemeinsamen [Kontoformulare](../../server/pages/README.md#kontoformulare).
In der lokalen Demo stehen die E-Mails in der Serverkonsole.

Die [Prüfanleitung](../../docs/checks.md) beschreibt den gemeinsamen Workspace-Check
einschließlich der DeutschLive-TypeScript-Prüfung.
