# Portfolio-Architektur

[Dokumentationsübersicht](README.md) · [Prüfungen](checks.md)

Das Portfolio verwendet einen gemeinsamen Django-Server mit Django 5.2.
Er stellt die Portfolio-Seiten, Projektberichte, Demo-Oberflächen und APIs
bereit. Drei Vite-Builds erzeugen die JavaScript- und CSS-Dateien der
Portfolio-Oberfläche, von DeutschLive und der Wohnungssuche.

## Ordner und Zuständigkeiten

| Ordner | Aufgabe |
| --- | --- |
| [frontend/](../frontend/) | TypeScript-Quellen der Portfolio-Oberfläche, gemeinsame Build-Werkzeuge, Node- und Browsertests |
| [apps/deutsch-live/](../apps/deutsch-live/) | TypeScript-Oberfläche mit React für Sprachlernen, Quiz und Audioplayer |
| [apps/wohnungssuche/](../apps/wohnungssuche/) | TypeScript-Oberfläche mit React-API und Preact-Laufzeit für Angebote, Suchprofile und Suchorte |
| [server/](../server/) | Django-Konfiguration, Datenmodelle, APIs, Templates und statische Dateien |
| [scripts/](../scripts/) | Zentraler Prüflauf für lokale Entwicklung und CI sowie Daten- und Browserhelfer |
| [frontend/scripts/](../frontend/scripts/) | Frontend-Prüfungen, Übersetzungskontrolle und Performance-Werkzeuge |
| [tools/performance/](../tools/performance/) | Separat installierbare Lighthouse-Abhängigkeiten für optionale Messungen |
| [.github/workflows/](../.github/workflows/) | Automatische Builds und Prüfungen auf GitHub |
| `runtime/` | Ignorierte lokale Prüfergebnisse und Arbeitsdateien |

`apps/` ist der gemeinsame Oberordner der beiden App-Oberflächen. Die
Wohnungssuche verwendet Vite, Preact und die Icons aus `frontend/node_modules/`.
DeutschLive läuft mit React selbst statt mit Preact und besitzt deshalb
eigene Node-Abhängigkeiten. Deshalb werden die Pakete in `frontend/` und
`apps/deutsch-live/` installiert.

## Vom Quellcode zur ausgelieferten Seite

```mermaid
flowchart LR
    subgraph Build["Beim Build"]
        Sources["frontend/ und apps/"] -->|Vite| Assets["Dateien unter server/assets/"]
    end
    subgraph Runtime["Beim Seitenaufruf"]
        Browser["Browser"] -->|Seiten und API-Anfragen| Django["Django und WhiteNoise"]
        Django -->|HTML, JavaScript, CSS, JSON| Browser
        Django <-->|Datenmodelle| Database[("SQLite")]
    end
    Assets -->|Dateien einlesen| Django
```

| Oberfläche | Build-Ausgabe |
| --- | --- |
| Portfolio | `server/assets/portfolio-dist/` |
| Wohnungssuche | `server/assets/portfolio/wohnungssuche/` |
| DeutschLive | `server/assets/deutschlive-dist/` |

Das Portfolio nutzt die React-API mit `preact/compat`. Django liest das
Vite-Manifest unter `server/assets/portfolio-dist/.vite/manifest.json` und bindet
die passenden Dateien ein. Projektübersicht und Projektberichte erhalten
zusätzlich auf dem Server gerendertes HTML. Der Portfolio-Build exportiert dafür
den Präsentationskatalog `.vite/projects-presentation.json`, den
[Django einliest](../server/pages/projects_overview.py).

Die Startseite lädt die Komponenten für separate Projekt- und Über-mich-Seiten
erst, wenn diese benötigt werden. Für direkte Aufrufe besitzen diese Seiten
eigene Vite-Einstiege. Gemeinsame Komponenten bleiben in geteilten Modulen.

Änderungen an diesen Oberflächen erfolgen in den Quellordnern. Die drei
Ausgabeordner werden beim jeweiligen Build neu erzeugt. Maßgeblich sind die
Vite-Konfigurationen für [Portfolio](../frontend/vite.config.ts),
[Wohnungssuche](../apps/wohnungssuche/vite.config.ts) und
[DeutschLive](../apps/deutsch-live/vite.config.ts).

Die Build- und Startbefehle stehen in der
[Hauptanleitung](../README.md#lokal-starten). Der Portfolio-Entwicklungsserver
unter Port 5173 bietet zusätzlich Vite mit automatischem Neuladen und leitet
API-Anfragen an Django weiter. Welche Stylesheets eine Seite dort erhält, legt
[pageStylesPlugin.ts](../frontend/src/lib/pageStylesPlugin.ts) fest. Die Auswahl
entspricht der Django-Vorlage
[index.html](../server/templates/pages/index.html).

Der [gemeinsame Prüflauf](../scripts/check_beirit.py) definiert Builds und Tests
für lokale Entwicklung und GitHub CI. Die Aufteilung in Prüfgruppen und die
Berichtspfade stehen in der [Prüfanleitung](checks.md).

### Skripte der Django-Seiten

Shop, Botanic, Vertragseditor, Wetter und die
gemeinsamen Seitenskripte laden klassische Skripte ohne Modulsystem. Ihre
TypeScript-Quellen liegen in `frontend/static-scripts/`, ein Ordner je Anwendung.
Nach einer Änderung die ausgelieferten `.js`-Dateien neu erzeugen:

```bash
npm --prefix frontend run build:static
```

Der Schritt entfernt nur die Typen; die Zielordner stehen in
[build-static-scripts.ts](../frontend/scripts/build-static-scripts.ts). Importiert
ein Skript eigene Module, werden sie zu einer Datei zusammengefügt. So liegen die
Teile des Wetter-Widgets in `site/weather/` und die des Vertragseditors in
`contracts/app/`; ausgeliefert werden nur `weather-widget.js` und `app.js`. Namen,
die `workspace.ts` und `assistant.ts` vom Vertragseditor mitbenutzen, gibt `app.ts`
ausdrücklich frei; ihre Typen stehen in `contracts/shared.d.ts`. Der Schritt gehört
auch zu `npm run build`. Ein Test in `npm test` meldet, wenn eine erzeugte Datei
nicht zu ihrer Quelle passt.

## Projekte und Routen

| Projekt | Aktive Quellen | Einstieg im gemeinsamen Server |
| --- | --- | --- |
| Sprachlernplattform | [DeutschLive](../apps/deutsch-live/), [lessons](../server/lessons/) | `/deutschlive/`, `/deutschlive/words` |
| Wohnungssuche | [App-Oberfläche](../apps/wohnungssuche/), [Housing-API](../server/pages/housing_api.py) | `/wohnungssuche/` |
| Botanic mit Wetter | [botanic](../server/botanic/) | `/botanic/`, `/botanic/wetter/` |
| Shop | [shop](../server/shop/) | `/shop/` |
| Vertragsgenerator | [contracts](../server/contracts/) | `/vertragsgenerator/` |
| Trainer Max | [Landingpage mit Python im Browser](../server/assets/portfolio/trainer-max/) | `/static/portfolio/trainer-max/index.html` (RU), `uk.html`, `de.html`, `en.html` |

Die frühere Vokabelbox ist in der Seite „Meine Wörter“ von DeutschLive
(`/deutschlive/words`) aufgegangen. `/vokabelbox/` und die alte statische Seite
leiten dauerhaft dorthin weiter; eine Sprache aus dem alten Link (`?lang=ru`)
übergibt die Weiterleitung als DeutschLive-Sprach-Cookie.

Die wichtigsten API-Einstiege sind `/api/projects/` für Projektdaten,
`/api/contact/` für Kontaktanfragen, `/deutschlive/api/` für die Lernplattform,
`/wohnungssuche-api/` für Suchprofile und Konten sowie `/api/shop/` für die
Shop-Demo. Die Routen sind in [server/config/urls.py](../server/config/urls.py)
und [server/pages/urls.py](../server/pages/urls.py) eingebunden.

## Daten und Demo-Betrieb

Django verwaltet die Konten, Datenmodelle und Migrationen. Die lokale
Python-Umgebung liegt unter `server/.venv/`; die SQLite-Datenbank standardmäßig
unter `server/data/db.sqlite3`. Lokale Datenbanken und Medien bleiben ignoriert,
ebenso Konfigurationsdateien wie `.env.local` und `.env.production`. Gemeinsame
Prüfungen verwenden separate temporäre Datenbanken und Verzeichnisse; Details
stehen in der [Prüfanleitung](checks.md).

Die [Portfolio-Grenzen](../README.md#musterdaten-und-grenzen) beschreiben den
Umgang mit Beispieldaten, Zahlungen und lokalen E-Mails. Separate Backends und
ältere Referenzprojekte wurden außerhalb des Repositorys archiviert.

Historische Datenmodelle und Migrationen sichern die Kompatibilität vorhandener
lokaler Datenbanken. Frühere geschäftliche Dienstleistungsfunktionen wie Terminbuchungen,
Kundenpostfach und Datenbankexport besitzen keine aktiven Routen oder
Admin-Oberflächen mehr. Vorhandene Weiterleitungen und referenzierte
Produktbilder bleiben Teil der Anwendung.

Der Terminkalender steht auf der Sprachdienstleistungs-Website im Abschnitt
`#terminkalender`. An freien Tagen öffnet „Diesen Tag anfragen“ ein Formular für eine
unverbindliche Terminanfrage (Wunschzeit, Gesprächsform, Name, E-Mail, optional Telefon,
Anliegen, Datenschutz-Zustimmung). Die
Web-Komponente `apps/sprachdienstleistungen-preparation/service-calendar.js` entsteht aus
`frontend/static-scripts/sprachdienstleistungen/service-calendar.ts`. Termine werden im Admin-Bereich der
separaten Sprachdienstleistungs-Demo über den Schnellzugriff **Termine**
beziehungsweise **Termine und Verfügbarkeit → Öffentlicher Kalender → Kalender-Belegungen**
gepflegt. Die ältere Liste des Dienstes heißt im Admin **Alte Buchungen (archiviert)**;
ihre Einträge wirken nicht auf den öffentlichen Kalender. Alte Buchungen, alte Sperrtage,
Rückrufwünsche, Kontaktanfragen, Kontaktantworten, Kontonachrichten, Kontodokumente und
Bewerbungen stehen nicht mehr im Menü. Die Startseite
verlinkt sie zugeklappt unter **Archiv** und nennt dort offene Kontaktanfragen; die Daten
bleiben unverändert.
Die App `service_calendar` speichert Termine ausschließlich als Datum, Beginn und Ende
in einer eigenen Tabelle; historische Kunden- und Termindaten werden nicht gelesen.
Ganze gesperrte Tage stehen in der Tabelle **Gesperrte Tage** (Datum und interner
Hinweis). Die Migration `0006_closed_days` übernimmt dafür einmalig Datum und Hinweis
aus der früheren Liste „Nicht verfügbare Tage“ des Service-Images. Die alten Einträge
bleiben unverändert, die alte Liste erscheint nicht mehr im Menü und wirkt nicht mehr
auf den Kalender.
Anfragen landen in der Tabelle **Terminanfragen** (nur lesbar, mit Haken „Erledigt“).
Im Portfolio bleiben die Kundendatensätze fiktiv. Die Terminpflege verlangt
Admin-Anmeldung und die jeweiligen Django-Modellberechtigungen; Schreibzugriffe
sind durch CSRF-Prüfungen geschützt. Zwischen zwei Terminen am selben Tag muss
mindestens eine Stunde Abstand liegen.

Die öffentliche Schnittstelle `/api/calendar-availability/?month=YYYY-MM`
liefert pro Datum nur die freien Zeiten als Paare aus Beginn und Ende, zum Beispiel
`[["09:00", "11:00"], ["14:40", null]]`; `null` bedeutet frei bis zum Ende des Tages,
eine leere Liste „Nicht verfügbar“. Vor und nach jeder Belegung bleibt eine Stunde
Abstand. Eine Lücke vor einer Belegung erscheint, wenn ein Termin von einer Stunde
hineinpasst; Anfragen müssen spätestens eine Stunde vor ihrem Ende beginnen. Namen,
Themen und Adressen der Belegungen liefert die Schnittstelle nie. Die Demo-Verfügbarkeit
reicht an Werktagen von 09:00 bis 17:00 Uhr; Wochenenden und gesperrte Tage sind
geschlossen. Website und Anfrageprüfung verwenden dieselbe Regel
(`free_windows` in `service_calendar/views.py`).

Der Browser liest diese Zusammenfassung ohne Cookies vom selben Server; das
Portfolio selbst enthält weder Kalender noch Schnittstelle. Die lokale Vorschau
(`scripts/preview_service_preparation.py`) liefert fiktive Beispielzeiten. Bei Ladefehlern zeigt der Kalender keine vermeintlich freien
Zeiten, sondern eine Fehlermeldung mit Wiederholen-Schaltfläche. Zahlungsfunktionen bleiben
deaktiviert; eine Anfrage ist keine Buchung.

`POST /api/calendar-request/` nimmt Anfragen als JSON ohne Cookies entgegen. Im
Service-Image leitet `service_preparation.middleware` den Pfad vor der Login- und
CSRF-Schicht des bestehenden Backends an `service_calendar.views.submit_request` weiter.
Die Ansicht akzeptiert nur Anfragen mit eigenem `Origin`, höchstens 8 KB, fünf Versuche
pro Stunde und Absender, ein leeres verstecktes Feld gegen Bots sowie nur Tage und
Uhrzeiten, die der Kalender als frei zeigt (bis 183 Tage im Voraus, vor 17:00 Uhr).
Ist `EMAIL_HOST` gesetzt, geht eine Benachrichtigung an `CONTACT_EMAIL`; ein Mailfehler
verwirft die gespeicherte Anfrage nicht. Die lokale Vorschau bestätigt Anfragen nur
und speichert nichts.

`scripts/prepare_service_preparation_context.py` legt die App samt Migrationen in den
Build-Kontext des Overlays, damit neue Tabellen beim Start migriert werden.
`scripts/apply_service_calendar.py` installiert die gemeinsame App in das separate
Service-Image und ersetzt ungültige Zeichen im konfigurierten Admin-Pfad durch
Bindestriche. Damit funktioniert insbesondere die URL-Auflösung auch dann, wenn
der alte Pfad ein Prozentzeichen enthielt. Die neue Datenbankmigration ergänzt
nur eine leere Tabelle und verändert keine vorhandenen Datensätze.
