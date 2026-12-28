# Wohnungssuche

Die aktive React/Preact-Oberfläche liegt in diesem Ordner; die persistente API
und ihre Eigentümerprüfungen liegen in
[server/pages/housing_api.py](../../server/pages/housing_api.py).

Installation, Builds und Start stehen in der [Hauptanleitung](../../README.md#lokal-starten),
der technische Aufbau und die Ausgabeordner in der
[Architektur](../../docs/architecture.md#vom-quellcode-zur-ausgelieferten-seite).
Änderungen erfolgen hier an den Quellen; der Build ersetzt die erzeugte App-Ausgabe.

## Einstieg und Entwicklung

Einstieg: `http://127.0.0.1:8000/wohnungssuche/`. Unterseiten sind `dashboard`,
`apartments`, `search-profiles`, `saved`, `sources`, `information`,
`login` und `register`. Der bisherige statische Einstieg und seine Hash-Routen
leiten nach `/wohnungssuche/` weiter; Hash und Suchparameter bleiben erhalten.
Die alten allgemeinen URLs führen ebenfalls zum neuen Namensraum.
Der Rücklink führt auf `/projekte/wohnungssuche-bodensee`.

Für Entwicklung vom Repository-Stamm:

```bash
npm --prefix apps/wohnungssuche run dev
```

Die API-Basis ist standardmäßig `/wohnungssuche-api/`. Ein abweichender lokaler
Pfad kann beim Build über `VITE_API_BASE` gesetzt werden. Musterdaten verwenden;
keine Anmeldetokens oder Zugangsdaten in einen Build einbetten.

## Daten und Bedienung

Die API bietet Registrierung, Anmeldung, Abmeldung, Suchprofile, Suchorte,
Beispielangebote und Quellen. Neue Konten bleiben bis zur Bestätigung ihrer
E-Mail-Adresse gesperrt. Erst danach gibt die Anmeldung einen Zugangstoken aus.
Abgelaufene Bestätigungslinks und vergessene Passwörter werden über die gemeinsamen
[Kontoformulare](../../server/pages/README.md#kontoformulare) behandelt.

### Bestätigen und Passwort zurücksetzen ohne E-Mail

Die lokale Demo erklärt bereits auf Login und Registrierung, dass keine E-Mail
an ein echtes Postfach zugestellt wird. Der Modus wird durch Django bestimmt:
`DEBUG=True`, `LOCAL_ACCOUNT_ACTIVATION_ENABLED=True`, abgeschalteter Mailversand,
Console-Mailbackend sowie Loopback-Host und Loopback-Verbindung müssen gemeinsam
vorliegen. Die öffentlichen Musterdateien enthalten diese lokale Konfiguration.

- Nach der Registrierung führt die App zur gemeinsamen Anmeldeseite. Im
  Beispielpostfach `/examplemail` steht der sechsstellige Aktivierungscode für
  genau diesen Browser. Er gilt eine Minute. Nach der Eingabe kann man sich
  anmelden und gelangt zurück zum Dashboard der Wohnungssuche.
- Auch die Anmeldung mit korrekten Zugangsdaten eines noch unbestätigten Kontos
  öffnet diesen Ablauf. Falsche Passwörter oder administrativ gesperrte Konten
  geben keinen Aktivierungscode frei.
- „Passwort vergessen?“ öffnet das gemeinsame Wiederherstellungsformular. Nach
  Eingabe der registrierten Adresse erscheint ein lokaler Wiederherstellungstoken
  im selben Browser. Er gilt zehn Minuten. „Token verwenden und Passwort setzen“
  öffnet direkt das Formular für ein neues Passwort; anschließend führt „Zum
  Login“ zurück zu `/wohnungssuche/login`. Es ist kein Konsolenzugriff nötig.

Lokale Token werden weder per E-Mail versendet noch in erzeugte URLs oder
Konsolenausgaben geschrieben. Die Tokenanzeige ist nur über dieselbe Session
verfügbar, geschützt gegen Caching und Suchmaschinenindexierung. Außerhalb des
ausdrücklich lokalen Modus bleibt der bestehende E-Mail-/Console-Ablauf aktiv.
`GET /wohnungssuche-api/auth/config/` liefert der Oberfläche die passenden
Hinweise und Kontolinks, aber keinen Aktivierungs- oder Wiederherstellungscode.

Suchprofile und Suchorte
werden in der gemeinsamen Django-Datenbank gespeichert. Jeder Zugriff und jede
Ortszuordnung wird auf den angemeldeten Nutzer begrenzt. Anlegen, Bearbeiten,
Löschen und Neuladen verwenden die gespeicherten Datensätze; bei fehlgeschlagenem
Speichern bleiben die Formulare erhalten. Abmeldung sperrt den Token; nach
Anmeldung entsteht ein neuer.

Der Gastmodus zeigt fiktive Angebote. Suchseitenlinks angemeldeter Konten bleiben
als manuelle Quellenlinks gekennzeichnet und sind keine geprüften Wohnungsangebote.
Nur das Betreiberkonto (Django-Superuser) sieht echte Angebote vom Bodensee und
löst Anbieteranfragen aus. Alle anderen Konten sehen wie Gäste die Beispielwohnungen.

## Somantic lokal einrichten

Der Django-Adapter liegt in
[server/pages/housing_live.py](../../server/pages/housing_live.py). Er verwendet
die [dokumentierte GraphQL-API](https://www.somantic.net/developers/docs). Nach
[Abschnitt 15.4 der Anbieterbedingungen](https://www.somantic.net/agb) dürfen die
Daten für eigene Zwecke gespeichert, nach Abschnitt 15.5 aber nicht ohne
schriftliche Zustimmung an Dritte weitergegeben oder veröffentlicht werden. Darum
ist die Liste auf das Betreiberkonto beschränkt.

1. Einen kostenlosen Somantic-Zugang im
   [Entwicklerbereich](https://www.somantic.net/developers) erstellen und den
   API-Schlüssel ausschließlich außerhalb des Repositorys in
   `~/.config/beirit-web/somantic.env` hinterlegen (Dateirechte `600`).
   `server/.env.local` darf nur Beispieldaten enthalten; die Datenprüfung lehnt
   echte Schlüssel ab. Keinen Schlüssel im Browser, in Git oder in Screenshots ablegen.
2. Folgende Einstellungen in diese Datei schreiben; den fiktiven Platzhalter ersetzen:

   ```dotenv
   HOUSING_SOMANTIC_ENABLED=True
   HOUSING_SOMANTIC_API_KEY=example-only-replace-locally
   HOUSING_SOMANTIC_MONTHLY_LIMIT=45
   ```

3. Vom Repository-Stamm `server/.venv/bin/python server/manage.py migrate`
   ausführen. Die Datei mit
   `set -a; . ~/.config/beirit-web/somantic.env; set +a` in die Shell laden und
   Django dort neu starten. Danach mit dem Betreiberkonto anmelden: Die Liste wird
   beim ersten Öffnen abgerufen. Ohne Schlüssel bleiben Demo und Profile
   bedienbar; es erfolgen keine Anbieteranfragen.

`GET /wohnungssuche-api/lake-offers/` liefert dem Betreiberkonto die gespeicherte
Liste und meldet, ob ein neuer Abruf fällig ist; andere Konten erhalten nur
`owner: false`. `POST /wohnungssuche-api/lake-offers/refresh/` fragt Somantic ab.
Die Oberfläche ruft es beim Öffnen auf, wenn die Liste etwa einen Tag alt ist;
„Jetzt aktualisieren“ löst es sofort aus. Es gibt keinen Zeitplan im Hintergrund.
Der Schlüssel bleibt im Django-Prozess; Zieladresse und GraphQL-Felder sind
festgelegt, Weiterleitungen und automatische Wiederholungen sind deaktiviert.

Das Standardbudget beträgt 45 Anfragen pro Kalendermonat in der Django-Zeitzone
und gilt für alle Prozesse derselben Datenbank. Auch
fehlgeschlagene Versuche zählen vorsorglich. Eine bedingte SQL-Aktualisierung
reserviert das Budget vor dem Abruf; der Zähler überlebt Prozessneustarts.
Der Code begrenzt jede Konfiguration auf höchstens 50 Anfragen. Ein Abstand von
zwei Sekunden schützt vor Doppelklicks und parallelen Abrufen. Anfragen anderer
Anwendungen mit demselben Schlüssel werden lokal nicht mitgezählt: Dafür einen
eigenen Schlüssel im kostenlosen Tarif verwenden und dessen Kontingent im
Anbieterkonto prüfen. Der Code bucht keinen Tarif und führt keine Zahlungen aus.

Etwa alle zwei Wochen liest ein vollständiger Abruf alle aktiven Mietwohnungen in
den Postleitzahlen der deutschen Seeseite von Singen bis Lindau (100 je Anfrage,
höchstens 1200). Dazwischen fragt die App nur neue Inserate ab, meist mit einer
Anfrage. Der Abstand richtet sich nach dem Rest des Monatsbudgets und hält den
nächsten vollständigen Abruf frei. Nur ein vollständiger Abruf entfernt Wohnungen,
die der Anbieter nicht mehr nennt; bis dahin können vergebene Wohnungen stehen bleiben.
„Neu“ heißt: in den letzten 48 Stunden inseriert. Gleiche Inserate auf mehreren
Portalen erscheinen einmal, mit Links zu den anderen. WG-Zimmer, Gesuche und
Ferienwohnungen werden am Titel erkannt und sind zunächst ausgeblendet.
Das ist keine vollständige Marktübersicht: Somantic nennt seine Portale nicht, und
manche Wohnungen werden nicht inseriert. Mit einem Suchprofil stehen die besten
Treffer oben; nicht bestätigte Ausstattung gilt als unbekannt, ohne Warmmiete
zählt beim Budgetfilter die Kaltmiete. Ergebnisse tragen Quelle und unveränderten Original-Link.
Beschreibungstexte, Bilder, Straßenadressen und Koordinaten werden nicht abgefragt.
Die Antwort und die App sind gegen HTTP-Caching beziehungsweise
Suchmaschinenindexierung gekennzeichnet.

Die Merkliste speichert Titel, Original-Link, Status und eine eigene Notiz, aber keine
weiteren Inseratsdaten. Mit Konto liegt sie in der Django-Datenbank
(`saved-listings/`, höchstens 200 Einträge je Konto), im Gastmodus nur im
Browser-Speicher.

„Vermieter anschreiben“ erstellt im Browser eine Nachricht zum Kopieren und öffnet
das Originalangebot. Somantic liefert keine Kontaktdaten; die Anwendung speichert
und versendet nichts. Bei Beispielwohnungen gibt es nur die Vorschau.

Automatisierte Prüfungen verwenden ausschließlich fiktive Anbieterantworten.
Ob das eigene Konto freigeschaltet ist und welche aktuellen Bodensee-Angebote
geliefert werden, lässt sich erst mit dem lokal hinterlegten Schlüssel prüfen.

## Dashboard und Filter

Das Demo-Dashboard zeigt neun erfundene Beispielwohnungen in echten Orten.

Der Match-Score wird im Browser aus den Angaben unter „Was suchst du?“ berechnet
(`src/matchScore.ts`): Warmmiete 35 Punkte, Ort 25, Zimmer 20, jede gewünschte
Ausstattung 10. Nur angegebene Wünsche zählen; das Ergebnis wird auf 100 umgerechnet.
Eine Miete über dem Budget erhält bis 25 % Überschreitung einen Teil der Punkte,
fehlende Angaben zählen halb. Geänderte Wünsche stehen als `wish_city`, `wish_rent`,
`wish_rooms` und `wish_extras` in der URL. Nach der Anmeldung gelten die Werte des
ausgewählten Suchprofils. Orte werden nach Namen verglichen; der Suchradius eines
Suchorts fließt nicht ein. Wünsche sortieren nur, Filter blenden Wohnungen aus.

Einzelwohnungen erscheinen unter „Angebote“, gespeicherte
Suchseiten unter „Quellen“. Suchseiten zählen nicht als Wohnungen und unterliegen
nicht den Mietpreisfiltern.

Angewendete Filter und die Sortierung stehen in der URL: `q`, `city`,
`max_cold_rent`, `max_warm_rent`, `social=1`, `hide_demo=1` und `sort`.
Neuladen, Lesezeichen und Browser-Zurück stellen die Suche wieder her.
Filteränderungen werden mit „Suchen“ übernommen; die Sortierung wirkt sofort.
Einzelne aktive Filter lassen sich über ihre Schaltflächen entfernen.

Die Filter verwenden flexible Spalten. Die mobile Navigation unterstützt
Schließen-Knopf, Hintergrundklick, Escape, Fokusbegrenzung, Browser-Zurück und
kleine Querformatbildschirme. Der direkte Rücklink ist auch ohne geöffnetes Menü
erreichbar. Die Erweiterungen liegen in [public/responsive.css](public/responsive.css)
und [navigation.ts](../../frontend/static-scripts/wohnungssuche/navigation.ts), aus
der `npm run build:static` in `frontend` die Datei `public/navigation.js` erzeugt.

## Gezielte Prüfungen

Voraussetzungen, Builds, temporäre Testdaten und Berichte beschreibt die
[Prüfanleitung](../../docs/checks.md). App-spezifische Befehle vom Repository-Stamm:

```bash
server/.venv/bin/python server/manage.py test pages.tests.test_housing_api pages.tests.test_housing_live pages.tests.test_housing_local_accounts pages.tests.test_local_password_reset
npm --prefix frontend run test:browser -- housing-responsive.spec.ts housing-navigation.spec.ts housing-search.spec.ts housing-live.spec.ts housing-local-accounts.spec.ts
npm --prefix frontend run test:housing
```

Die Browserprüfung `test:housing` verwendet die echte API. Zwei fiktive Konten
prüfen Speicherung, Eigentümerprüfung, Neuladen, einen Django-Prozessneustart,
Abmeldung, Kontowechsel und bedienbare Fehler auf Handy und Desktop.

Die mitgelieferten [Lizenzhinweise](public/THIRD_PARTY_LICENSES.md) bleiben erhalten.
