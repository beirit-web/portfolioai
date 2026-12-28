# Beirit Web Portfolio

![Python, Django, React/Preact, TypeScript, SQLite und Vite][technologien]

Persönliches Entwicklerportfolio von Eugen mit sechs demonstrativen
Webprojekten auf Basis von Django und React/Preact.

**Stand:** In Entwicklung. Das Portfolio ist öffentlich erreichbar; die Demos
verwenden fiktive Beispielinhalte und nehmen keine Zahlungen an.

Öffentlich bleiben nur mein Vorname, mein Foto und die Marke Beirit Web; nur die
Sprachdienstleistungs-Website nennt meinen vollständigen Namen.
Persönliche Adresse, Geburtsdaten, Telefonnummern und E-Mail-Adressen werden
nicht veröffentlicht. Kontakt erfolgt über das Formular; rechtliche Beispiele
und Demo-Daten verwenden ausschließlich fiktive Angaben.

Die [Projektdokumentation](docs/README.md) führt zu Architektur, Demo-Routen,
Prüfungen und Lizenzhinweisen.
Meinen persönlichen Entwicklungsweg beschreibt die
[Entwicklungsgeschichte](docs/ENTWICKLUNGSGESCHICHTE.md).

## Projekte im Überblick

Die Cover stammen aus dem Portfolio-Karussell. Ein Klick auf ein Bild öffnet
den zugehörigen Demo-Screenshot.

|    Sprachlernplattform    |      Online-Shop      |       Wohnungssuche        |
| :-----------------------: | :-------------------: | :------------------------: |
|   [![Sprachen][c1]][s1]   |   [![Shop][c2]][s2]   |    [![Wohnen][c3]][s3]     |
|      Lernen und Quiz      | Katalog und Warenkorb |    Angebote und Filter     |
| React, TypeScript, Django |   Django, JavaScript  | TypeScript, Preact, Django |
|      [Quellcode][q1]      |    [Quellcode][q2]    |      [Quellcode][q3]       |

|   Botanic mit Wetter  |        Vertragsgenerator         |        Trainer Max        |
| :-------------------: | :------------------------------: | :-----------------------: |
|  [![Botanic][c4]][s4] |       [![Vertrag][c5]][s5]       |   [![Trainer][c6]][s6]    |
| Pflanzen und Gießplan | Vertragsstudio mit optionaler KI | Landingpage mit Anmeldung |
|     Python, Django    |        Django, JavaScript        |     HTML, CSS, Python     |
|    [Quellcode][q4]    |         [Quellcode][q5]          |      [Quellcode][q6]      |

Weitere Ansichten und die Herkunft der Screenshots stehen im
[Bildnachweis](server/assets/images/portfolio-previews/README.md).

## Vertragsstudio

Unter `http://localhost:8000/vertragsgenerator/` lassen sich Mietverträge,
Fahrzeug-Kaufverträge und einfache Kaufverträge mit fiktiven Beispieldaten
vorbereiten. Zum aktuellen Funktionsumfang gehören:

- Vorlagenübersicht und lokale Entwurfsablage mit Suche, Duplizieren und Wiederöffnen.
- Editor mit Live-Vorschau, einzeln leerbaren Eingabefeldern und automatischer
  Speicherung der Arbeitskopie im Browser.
- Eigene Mietvertragsgestaltung mit Vertragsparteien, Mietobjekt und Mietbeginn,
  hervorgehobenen Miet- und Kautionsbeträgen sowie Unterschriftsbereich.
- TXT-Export, Kopieren und PDF-Ausgabe über den Browser-Druckdialog;
  Schriftgröße und eigenes Logo sind einstellbar.
- Optionaler Gemini-Assistent für Vertragsentwürfe, sprachliches Verbessern und
  Kürzen. Vorschläge werden erst nach ausdrücklicher Übernahme in den Editor geladen.

Die [Dokumentation des Vertragsgenerators](server/contracts/README.md) beschreibt
die lokale KI-Konfiguration, Begrenzungen, Datenverarbeitung und Prüfungen.
Die KI ist in der öffentlichen Beispielkonfiguration deaktiviert.

Als nächste Verbesserungen sind ein mobiler Lesemodus, gezielte KI-Rückfragen,
ein direkter PDF-Download und ein Vergleich gespeicherter Entwürfe vorgesehen.
Diese Erweiterungen sind noch nicht umgesetzt.

## Lokal starten

Das Backend verwendet Django 5.2 LTS. Benötigt werden Python 3.14 und
Node.js ab 22.19.0. Alle Befehle werden vom Repository-Stamm aus ausgeführt:

```bash
python3 -m venv server/.venv
server/.venv/bin/python -m pip install -r server/requirements.lock
cp -n server/.env.example server/.env.local
chmod 600 server/.env.local
npm --prefix frontend ci
npm --prefix apps/deutsch-live ci
npm --prefix frontend run build
npm --prefix frontend run build:housing
npm --prefix apps/deutsch-live run build
server/.venv/bin/python server/manage.py migrate
server/.venv/bin/python server/manage.py runserver
```

Das Portfolio läuft unter `http://127.0.0.1:8000/`. Für die Frontend-Entwicklung:
`npm --prefix frontend run dev`.

### Konfiguration: eine Vorlage, eine lokale Datei

- `server/.env.example` ist die öffentliche Vorlage mit fiktiven Werten.
  Sie dokumentiert die Einstellungen und wird für isolierte Tests und Builds verwendet.
- `server/.env.local` ist die einzige automatisch geladene lokale `.env`-Datei.
  Auch diese Datei enthält in diesem Portfolio ausschließlich fiktive Beispielwerte;
  sie bleibt aus Git und dem Container ausgeschlossen. Echte Zugangsdaten werden
  als Prozessvariablen oder über die unsichtbare Abfrage des Mailstarters übergeben.
  Der obige Kopierbefehl überschreibt keine vorhandene Datei.
- `.env` und `.env.orig` werden nicht mehr geladen. Alte Sicherungen gehören in
  das ignorierte Verzeichnis `runtime/`, nicht neben die aktive Konfiguration.

Prozessvariablen haben Vorrang vor der lokalen Datei. Im Hosting kommen die
Werte direkt vom Secret-Speicher des Anbieters; Produktionspasswörter werden
nicht in die lokale Konfiguration kopiert. Für lokale Admin-Konten sind
`ADMIN_NAME` und `ADMIN_PASSWORD` vorgesehen. Die Aliasnamen mit `DJANGO_`
bleiben unterstützt; pro Einstellung nur eine Schreibweise verwenden.

Die Frontends benötigen für den üblichen Betrieb keine eigene `.env`-Datei.
Ihre `.env.example`-Vorlagen dokumentieren optionale Anpassungen. `VITE_`-Werte
sind im Browser sichtbar und dürfen keine Geheimnisse enthalten.

Für den lokalen Demo-Link kann die ignorierte Datei `runtime/local-demo-links.json`
ein öffentliches Ziel enthalten, zum Beispiel:

```json
{"language_services": "https://languages.example.com/"}
```

Diese Datei wird nur bei `manage.py runserver` mit aktiviertem `DEBUG` gelesen,
wenn `LANGUAGE_SERVICES_DEMO_URL` nicht gesetzt ist. Eine ausdrücklich gesetzte
Variable hat Vorrang; ein leerer Wert deaktiviert den Link. So bleibt das lokale
Demo-Ziel auch bei normalen Serverneustarts erhalten. Nach Änderungen an der
JSON-Datei den Entwicklungsserver neu starten. Tests, Builds und das Hosting
verwenden diese Datei nicht. Zugangsdaten gehören nicht in die Demo-Link-Datei.

Registrierung lokal ausprobieren: `http://localhost:8000/register/` öffnen,
ein fiktives Testkonto anlegen und anschließend im selben Browser
`http://localhost:8000/examplemail` öffnen. Den dort angezeigten sechsstelligen
Code innerhalb einer Minute auf der Anmeldeseite eingeben. Danach sind die
Anmeldefelder freigeschaltet. Das Konto bleibt gespeichert; spätere Anmeldungen
benötigen nur E-Mail-Adresse und Passwort. Abgelaufene Codes können im
Beispielpostfach ersetzt werden. Die [Konto-Dokumentation](server/pages/README.md#lokale-aktivierung-im-browser)
beschreibt den Ablauf und die lokale Begrenzung.

## Musterdaten und Grenzen

Dieses Repository enthält fiktive Beispielkonfiguration und lokale Portfolio-Demos.
Öffentliche Kontakt- und Über-mich-Angaben des Eigentümers bleiben erhalten.
Nur `.env.example`-Vorlagen sind öffentlich; die aktive `.env.local`,
Datenbanken, Medien und Backups bleiben ignoriert.
Aktivierungscodes erscheinen im lokalen Beispielpostfach; Wiederherstellungs-E-Mails
werden in der Konsole ausgegeben. Zahlungen und Billing-Webhooks sind deaktiviert.
Der [Portfolio-Container](docs/container.md) enthält eine allgemeine Build- und
Startkonfiguration. Konkrete Hosting-Ziele, deren Konfiguration und private
Zugangsdaten bleiben außerhalb des öffentlichen Repositories.

Tests belegen geprüfte Abläufe; sie sind keine Zusage allgemeiner Produktreife.

## Repository und Lizenz

Das einzige Push-Ziel ist `git@github.com:beirit-web/portfolioai.git`.
Pushes benötigen einen ausdrücklichen Auftrag. Ein Push löst kein Deployment aus.
Der lokale Commit- und Push-Schutz lässt sich mit
`git config core.hooksPath scripts/git-hooks` aktivieren. Vor einem Commit werden
Arbeitsstand, Git-Index und lokale Beispielkonfigurationen geprüft. Auch ignorierte
Umgebungsdateien dürfen in diesem Arbeitsbereich nur fiktive Werte enthalten.

Der eigene Projektcode steht unter der [MIT-Lizenz](LICENSE), Copyright
2025–2026 Eugen, Beirit Web. Er kann unter diesen Bedingungen als
Vorlage kopiert, angepasst und weiterentwickelt werden. Für übernommene
Bestandteile gelten die [jeweiligen Drittlizenzen](docs/licenses/README.md).

[technologien]: docs/images/portfolio-technologies.svg
[c1]: server/assets/images/portfolio-covers/sprachdienstleistungen-cover-v1-240.webp
[c2]: server/assets/images/portfolio-covers/online-shop-cover-v1-240.webp
[c3]: server/assets/images/portfolio-covers/wohnungssuche-bodensee-cover-v1-240.webp
[c4]: server/assets/images/portfolio-covers/enbt-botanic-cover-v1-240.webp
[c5]: server/assets/images/portfolio-covers/vertragsgenerator-cover-v1-240.webp
[c6]: server/assets/images/portfolio-covers/trainer-max-cover-v1-240.webp
[s1]: server/assets/images/portfolio-previews/sprachdienstleistungen-desktop.webp
[s2]: server/assets/images/portfolio-previews/online-shop-desktop.webp
[s3]: server/assets/images/portfolio-previews/wohnungssuche-bodensee-desktop.webp
[s4]: server/assets/images/portfolio-previews/enbt-botanic-desktop.webp
[s5]: server/assets/images/portfolio-previews/vertragsgenerator-desktop.webp
[s6]: server/assets/images/portfolio-previews/trainer-max-desktop.webp
[q1]: apps/deutsch-live/
[q2]: server/shop/
[q3]: apps/wohnungssuche/
[q4]: server/botanic/
[q5]: server/contracts/
[q6]: server/assets/portfolio/trainer-max/
