# Portfolio-Container

## Sprachdienstleistungs-Auftritt in Vorbereitung

Unter `apps/sprachdienstleistungen-preparation/` liegt die eigenständige,
zweisprachige Website als Portfolio-Vorschau ohne verbindliches Angebot, dem freigegebenen
Namen Eugen Beirit und dem freigegebenen Profilfoto als Porträt
(`portrait.webp`, 720 × 960, ohne Metadaten). Start im Repository-Stamm:
`python3 scripts/preview_service_preparation.py`.
Der lokale Server lauscht ausschließlich auf `127.0.0.1:8766`.

Die Auslieferungslogik in `server/service_preparation/` wird von Vorschau und
Deployment gemeinsam verwendet. Nur ausdrücklich freigegebene Dateien
werden ausgeliefert; Quellcode, Verzeichnislisten und Umgebungsdateien sind nicht
öffentlich. Öffentliche Seiten akzeptieren nur GET und HEAD und setzen eine
strikte Content Security Policy sowie `noindex`. Alte Links zu Impressum,
Datenschutz, Leistungen und dem persönlichen Abschnitt werden weitergeleitet.
Links zu Kontakt, Buchung und Spenden führen zum Vorbereitungshinweis; Schreibzugriffe
auf diese alten Einstiege bleiben gesperrt.

Die erste Sprachwahl folgt der bevorzugten Browsersprache: Russisch für `ru`,
sonst Deutsch. Eine explizite Auswahl über `?lang=de` oder `?lang=ru` hat Vorrang.
Seite und Sprungmarke bleiben beim Sprachwechsel erhalten, ohne Cookies oder
Browserspeicher. Die Startseite ist auf das Angebot ausgerichtet: Leistungen mit
Einsatzgebiet, typische Einsatzbereiche, Ablauf, Grundsätze (Vertraulichkeit,
Neutralität, Grenzen, transparente Vereinbarungen) und häufige Fragen. Der Abschnitt
„Über mich“ enthält nur die für die Sprachbegleitung relevanten Auszüge der
freigegebenen biografischen Texte. Es werden keine Preise und keine Wohn- oder
Geschäftsadresse veröffentlicht, auch nicht in Impressum und Datenschutz; ein Test
prüft das für alle vier Seiten in beiden Sprachen. Solange die Seite ein Portfolio ist, erwähnt sie
weder Preise noch Kosten; ein Test prüft das für beide Sprachen. Die Kontaktangabe in `frontend/static-scripts/sprachdienstleistungen/release-content.ts` bleibt leer und deaktiviert.

Dazu kommen ein erfundenes Beispielgespräch, ein kleines Wörterbuch und ein Bereich für
Praxen und Einrichtungen mit dem druckbaren Infoblatt `infoblatt.html` (A4, immer zweisprachig).
Der Server setzt dort den Namen der Website ein.

Nach einer Terminanfrage erhält der Besucher automatisch eine Eingangsbestätigung in der Sprache
der Seite (`service_calendar/visitor_mail.py`), wenn Mailversand und `CONTACT_EMAIL` eingerichtet
sind. Sie enthält weder Name noch Nachricht, weil die E-Mail-Adresse nicht geprüft ist, und geht
höchstens dreimal in 24 Stunden an dieselbe Adresse.

Vom 1. Dezember bis 6. Januar fallen auf der Startseite große Schneeflocken (`snow.ts`),
und unter der Kopfzeile hängt eine Girlande mit Kugeln, Keksen und Lichtern. Die Bilder
`christmas-*.svg` liegen gleich auch im Portfolio unter `server/assets/images/christmas/`.
Sie blockieren keine Klicks, starten nicht bei der Geräteeinstellung „Bewegung reduzieren“
und lassen sich mit der Schaltfläche unten links aus- und einschalten. Die Auswahl wird
nicht gespeichert. Portfolio und DeutschLive nutzen denselben Schnee (`static-scripts/site/snow/flakes.ts`).

Favicon (SVG, ICO und PNG) und Apple-Touch-Icon verwenden das vorhandene
Initialenzeichen. Titel, Beschreibungen, Canonical- und Sprachalternativen sowie
Open-Graph-/Twitter-Metadaten werden bereits im HTML ausgeliefert. Die deutsche
und russische Fassung teilen sich die Datenquelle `translations-data.js` mit der
Sprachumschaltung im Browser; `?lang=ru` liefert russischen Text auch ohne JavaScript.
`SERVICE_PREPARATION_ORIGIN` setzt den kanonischen HTTPS-Ursprung ausschließlich
in der Hosting-Konfiguration, beispielsweise `https://languages.example.com`.
Ohne diese Angabe wird der bereits von Django geprüfte Request-Ursprung verwendet;
der lokale Vorschau-Server verwendet seinen Loopback-Ursprung.

Die Vorbereitungsseiten bleiben mit `noindex, nofollow` gekennzeichnet. Die
Robots-Regeln lassen die öffentlichen Seiten und Icons zum Lesen dieser Angaben
zu, sperren aber die übrigen Backend-Pfade. Die frühere Sitemap wird durch eine
leere Sitemap ersetzt, solange keine Seiten zur Indexierung freigegeben sind.
Es werden keine Geschäftsadresse, Bewertungen oder Qualifikationen erfunden.

Impressum und Datenschutzhinweise sind weiterhin unvollständige Entwürfe.
Ein Aufbauhinweis und `noindex` ersetzen keine erforderlichen Anbieterangaben
oder vollständigen Datenschutzhinweise. Tatsächliche Anbieterangaben und
Datenverarbeitungen müssen vor dem geschäftlichen Start geklärt werden.

### Gezieltes Deployment auf eine vorhandene Service-App

Nur nach ausdrücklichem Auftrag für die jeweilige zulässige App:

1. Das aktuelle Image und die bestehende Konfiguration prüfen und das Image als
   Rückfallversion festhalten. Datenbank, Volume und Secrets bleiben bestehen.
2. Mit `python3 scripts/prepare_service_preparation_context.py /tmp/service-preparation-build`
   einen neuen, isolierten Build-Kontext erstellen. Er enthält ausschließlich
   freigegebene öffentliche Dateien, Laufzeitcode, Tests und den Installer.
3. Das Overlay mit `scripts/service-preparation.Dockerfile` aus diesem Kontext
   bauen. `SERVICE_BASE_IMAGE` muss das zuvor geprüfte Service-Image mit Digest
   sein, zum Beispiel `registry.example.com/service@sha256:<verified-digest>`.
   Das Dockerfile liegt im erzeugten Kontext bereits als `Dockerfile` vor.
4. Das Overlay ergänzt eine Middleware vor der bisherigen Login-Pflicht.
   Die vorhandenen Sicherheits-Middlewares, Administration, Kalender und übrigen
   Backend-Routen bleiben erhalten. Die Laufzeittests laufen auch im Build.
   Der Build installiert außerdem Django, Pillow und sqlparse in den Versionen aus
   `server/requirements.lock` und
   ersetzt die ab Django 5.1 ignorierte Einstellung `STATICFILES_STORAGE`.
   `verify_service_image.py` prüft danach mit einer leeren Wegwerfdatenbank
   Migrationen, öffentliche Seiten, Anmeldung und alle Verwaltungsseiten.
   Der Installer entfernt die Dateien des alten Kundenbereichs. Unter `/static/` bleiben nur
   die in `KEPT_ASSETS` (`scripts/apply_service_preparation.py`) genannten und die von Djangos Admin;
   nennt der Admin eine fehlende Datei, bricht der Build ab. Die alten Seiten
   (`OLD_PATHS` in `service_preparation/site.py`) leiten auf die Startseite um. Die Seiten zum Zurücksetzen
   des Passworts bringt das Overlay selbst mit (`service_preparation/templates/`).
   Das Overlay ersetzt außerdem Djangos Passwort-Backend durch dasselbe mit Anmeldesperre
   (`service_calendar/anmeldesperre.py`). Von unbekannten Geräten aus sperrt sie nach 5 Fehlversuchen
   je IP-Adresse und Benutzername, 20 je IP-Adresse (100 am Tag) oder 10 je Konto über alle Adressen
   (30 am Tag). Nach einer vollständigen Anmeldung bekommt das Gerät ein signiertes Cookie und hat
   danach nur einen eigenen Zähler: Ein Fremder kann den Inhaber so nicht aussperren. Die Adresse
   kommt aus `Fly-Client-IP`, aber nur bei Anfragen vom internen Fly-Proxy; bei IPv6 zählt
   das ganze /64-Netz. Das Portfolio nutzt dieselben Grenzen (`server/pages/login_security.py`),
   dort macht zusätzlich ein erfolgreicher Passwort-Reset den Browser zum bekannten Gerät. Die Zähler liegen
   in der Datenbank (`service_calendar/begrenzung.py`) und gelten damit für alle
   Server-Prozesse gemeinsam, ebenso die Grenze für Terminanfragen.
   Dazu kommt eine freiwillige Zwei-Faktor-Anmeldung nach TOTP (`service_calendar/zweifaktor.py`):
   eingerichtet unter „Terminkalender → Zwei-Faktor-Anmeldung“, danach fragt der Admin
   nach dem Passwort einen Code aus der Authenticator-App ab. Falsche Codes zählen zur Anmeldesperre.
   Der Ablauf (`service_calendar/zweifaktor_basis.py`, `totp.py`) gilt genauso im Portfolio-Admin
   (`server/pages/zweifaktor.py`, eigene Tabelle). Dort wartet die ganze Sitzung auf den Code;
   Apps bekommen solange `two_factor_required`. Notschalter in beiden Apps:
   `fly ssh console -a <app> -C "python manage.py zweifaktor_aus <benutzername>"`.
   Schlägt etwas fehl, entsteht kein Image. Bei Updates die Versionen im
   Dockerfile und in `server/requirements.lock` gemeinsam anheben; ein Test vergleicht sie.
5. Nach dem Deployment Homepage, beide Sprachen, Assets, alte Links, Healthcheck
   und den unveränderten Volume-Verweis prüfen. Bei einem Fehler das festgehaltene
   vorherige Image auf derselben App wiederherstellen.

Keine Zugangsdaten, produktiven Kontaktdaten oder tatsächlichen Hosting-Domains
in Beispielkonfigurationen übernehmen. Der Haupt-Portfolio-Container wird durch
dieses separate Overlay nicht verändert. Zahlungen bleiben deaktiviert.

Prüfungen im Repository-Stamm:

```sh
PYTHONPATH=server server/.venv/bin/python -m unittest service_preparation.tests
python3 -m unittest discover -s scripts -p test_service_preparation.py
python3 -m unittest discover -s scripts -p test_setup_fly_contact_mail.py
python3 scripts/check_portfolio_data.py
```

## Container-Aufbau

Die geprüften Python-Versionen sind in `server/requirements.lock` festgehalten;
Container und CI installieren diese Versionen. `requirements.txt` beschreibt
die zulässigen Versionsbereiche. Bei Updates Lockdatei, Sicherheitsabgleich
und Tests gemeinsam aktualisieren.

Das Dockerfile baut Portfolio und DeutschLive mit Node 22 und
liefert sie über Django, WhiteNoise und Gunicorn aus. Für `collectstatic` wird
ausschließlich `server/.env.example` verwendet. Umgebungsdateien, lokale
Datenbanken, Uploads, virtuelle Umgebungen und Git-Verlauf sind vom Build-Kontext
ausgeschlossen. Das Laufzeit-Image enthält keine `.env` und benötigt keine
Zugangsdaten zum Bauen.

Lokal wird ausschließlich `server/.env.local` automatisch geladen; eine neue
Installation erstellt sie einmalig aus `.env.example`. Die Vorlage wird zur
Laufzeit nicht automatisch als Ersatz geladen. Im Container liefern
Prozessvariablen die Konfiguration; `.env.local` und alte `.env.orig` werden
nicht ins Image kopiert.

Der Asset-Build berücksichtigt auch die Django-Templates für die generierten
Tailwind-Klassen. Der gemeinsame DeutschLive-Routenkatalog liegt im Image unter
`/apps/deutsch-live/src/seo/routes.json`, damit Django ihn beim Start laden kann.

Runtime-Werte werden vom Hosting-Dienst als Prozessvariablen übergeben. Eine
vorhandene Hosting-Konfiguration und deren Secrets bleiben dort erhalten.
Mindestens erforderlich sind:

- `DJANGO_SECRET_KEY` oder `SECRET_KEY`: privater Wert, kein Sample-Platzhalter.
- `DJANGO_ALLOWED_HOSTS` oder `ALLOWED_HOSTS`, etwa `portfolio.example.com`.
- `CSRF_TRUSTED_ORIGINS`, etwa `https://portfolio.example.com`.
- `SITE_URL`, etwa `https://portfolio.example.com`.
- `DJANGO_ADMIN_URL` oder `ADMIN_URL` sowie `AUTH_URL_PREFIX`,
  `PASSWORD_RESET_INVALID_URL`, `PASSWORD_RESET_URL`, `PASSWORD_RESET_DONE_URL`,
  `PASSWORD_RESET_CONFIRM_PREFIX`, `PASSWORD_RESET_COMPLETE_URL`.

Die Auth-Pfade können alternativ mit `DJANGO_`-Präfix angegeben werden.
Öffentlich freigegebene Kontaktangaben kommen aus der vorhandenen Runtime-
Konfiguration; Zugangsdaten gehören weder in Dateien dieses Repositories noch
in Docker-Build-Argumente.

Der Container verwendet `/code`, statische Dateien unter `/code/staticfiles`,
Port `8000` und standardmäßig `DB_PATH=/data/db.sqlite3`,
`DB_BACKUP_PATH=/data/db_backups`, `MEDIA_ROOT=/data/media`. Für persistente
Daten muss `/data` auf einem Volume liegen. Ein vorhandener Datenbankpfad muss
beibehalten werden. `PORT`, `WEB_CONCURRENCY` und `GUNICORN_THREADS` sind
konfigurierbar; Standard ist ein Worker mit vier Threads.

Der Einstiegspunkt bereitet nur die konfigurierten Datenverzeichnisse und
SQLite-Dateien vor und wechselt anschließend zum Benutzer `app` (UID 10001).
Der Image-Build stellt lesbare Rechte für den öffentlichen Anwendungscode her
und prüft Django-Start, Konfiguration und Template-Zugriff bereits als UID 10001.
Dabei werden ausschließlich die fiktive Vorlage und temporäre Datenpfade verwendet.
Vor ausstehenden Migrationen sichert er eine vorhandene Datenbank mit der
SQLite-Backup-API. Sicherungen werden nicht automatisch gelöscht. Schlägt die
Sicherung fehl, startet keine Migration. Danach startet Gunicorn.

HTTPS wird am vertrauenswürdigen Reverse-Proxy terminiert, der
`X-Forwarded-Proto: https` setzt. HTTP-Healthchecks müssen ebenfalls diesen
Header und einen erlaubten Host senden. Debug-Modus, Uploads, lokale Kontoaktivierung und KI-Dienste bleiben im Container deaktiviert.
Externer Mailversand ist standardmäßig deaktiviert und kann für echte Konten
gezielt über `ACCOUNT_EMAIL_DELIVERY_ENABLED=true` aktiviert werden.
Der Upload-Schalter verhindert auch das Dekodieren und Speichern von Profilbildern
bei der Registrierung, selbst wenn eine Datei direkt per HTTP eingereicht wird.
Bei deaktiviertem Versand verwirft das Mail-Backend Nachrichten ohne Ausgabe
ihrer Inhalte in Logs. Registrierungen dürfen dabei keinen erfolgreichen Versand
vortäuschen: Ohne Bestätigungsversand wird kein neues Konto angelegt.
Zahlungen und Billing-Webhooks bleiben durch den vorhandenen Anwendungscode
deaktiviert.

Der Container erzwingt die Content Security Policy. Eingebettete Skripte aus
den Django-Templates erhalten pro Antwort einen zufälligen Nonce; JavaScript
in HTML-Ereignisattributen und Skripte ohne passende Freigabe werden blockiert.
Inline-CSS bleibt für die bestehenden Oberflächen erlaubt. Eine eigene
`CONTENT_SECURITY_POLICY` muss für Template-Skripte den Platzhalter
`'nonce-{nonce}'` enthalten. Dynamisches HTML darf nicht unabhängig vom
zugehörigen CSP-Header zwischengespeichert werden. Die Browserprüfungen laufen
ebenfalls mit aktiv erzwungener CSP und prüfen erlaubte sowie blockierte Skripte.

Ein Build mit `docker build -t portfolio-demo .` erzeugt ausschließlich ein
Image. Dieses Repository enthält keinen automatischen Deployment-Workflow.
Ein konkretes Hosting-Ziel wird nur durch eine ausdrücklich autorisierte
Bereitstellung außerhalb des öffentlichen Beispielcodes festgelegt.

Die frühere Service-Website kann separat als Demo erhalten bleiben.
`LANGUAGE_SERVICES_DEMO_URL=https://languages.example.com/` konfiguriert das
HTTPS-Ziel des Links „Service-Website als Demo öffnen“ auf der Projektseite.
Der lokale Einstieg `/demos/sprachdienstleistungen/` leitet ausschließlich
GET- und HEAD-Aufrufe weiter, ohne Besucherparameter oder Formulardaten.
Das Ziel muss ohne Zugangsdaten, Query-String und Fragment konfiguriert sein.
Ohne gültiges Ziel erscheint eine Nichtverfügbarkeitsseite. Die eigenständige
Demo muss weiterhin ohne Buchungen oder aktive Zahlungsfunktionen betrieben
werden; ihre Datenbank und Dateien gehören nicht in dieses Repository.

## Echte Konten vor einer Veröffentlichung

SMTP wird ausschließlich über Runtime-Prozessvariablen konfiguriert:
`ACCOUNT_EMAIL_DELIVERY_ENABLED=true`, `EMAIL_HOST`, `EMAIL_PORT`,
`EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` und genau eines
von `EMAIL_USE_TLS` oder `EMAIL_USE_SSL`. Zertifikatsprüfung bleibt aktiv.
Bei aktiviertem Versand führt der Container vor Migrationen `check_release`
aus und startet bei ungültiger Konfiguration nicht. Dieser Check stellt keine
Verbindung her und sendet keine Mail. Ein vorheriger manueller Lauf von
`python manage.py check_release --connect-mail` prüft zusätzlich TLS und
SMTP-Anmeldung, aber noch nicht die Zustellung ins Postfach.

`SITE_URL`, `ALLOWED_HOSTS` und `CSRF_TRUSTED_ORIGINS` müssen zum öffentlichen
HTTPS-Ursprung passen, beispielsweise `https://portfolio.example.com`.
`PASSWORD_RESET_DOMAIN` bleibt leer oder entspricht dessen Host.
Der lokale SMTP-Teststarter mit localhost-Links ist keine Produktionskonfiguration.
Ein privater, stabiler `DJANGO_SECRET_KEY` bleibt bei Neustarts erhalten.
Keine Zugangsdaten in Repository-Dateien oder Docker-Build-Argumenten ablegen.

Hinter einem Reverse-Proxy werden Client-Adressen nur bei explizitem Vertrauen
übernommen: `TRUSTED_PROXY_CIDRS` enthält die tatsächlich verwendeten direkten
Proxy-Peers; `CLIENT_IP_HEADER=HTTP_FLY_CLIENT_IP` verwendet bei Fly den vom
Proxy gesetzten Einzelwert. Als Alternative ist `HTTP_X_REAL_IP` möglich.
Auf Fly erreicht der Proxy die Maschine über deren Gateway im privaten Bereich
`172.16.0.0/12`; dieser Bereich ist von außen nicht erreichbar.
Keine allgemeine Freigabe von `0.0.0.0/0` oder `::/0`. Direkter öffentlicher
Zugriff auf Gunicorn muss ausgeschlossen sein; vorgeschaltete Proxies müssen
fremde Header überschreiben. Ungeprüfte `X-Forwarded-For`-Werte werden ignoriert.
Siehe [Fly-Headerdokumentation](https://docs.fly.io/networking/request-headers).
Vor Veröffentlichung prüfen, dass zwei externe Clients unterschiedliche
Missbrauchsbudgets erhalten und manipulierte Header keinen Bypass ermöglichen.

E-Mail-Änderungen im Profil erfordern das aktuelle Passwort. Die bisherige
Adresse wird informiert, die neue Adresse bekommt einen 30 Minuten gültigen
Einmallink. Erst dessen Bestätigung mit Passwort ändert Login und Wiederherstellung.
Alle bisherigen Sitzungen und API-Anmeldetokens werden dabei ungültig.

## Kontakt für Sicherheitsmeldungen

`/.well-known/security.txt` nennt die Adresse aus `SECURITY_CONTACT_EMAIL`.
Ohne diesen Wert antwortet die Seite mit 404. Die Adresse ist öffentlich und wird
nur über die Runtime-Konfiguration des Hostings gesetzt, nicht im Repository.
Auch die Sprachdienstleistungs-Website verwendet diese Variable. Ihr Overlay
beantwortet die Seite selbst, damit nie der Beispielkontakt des älteren Backends
erscheint. Außerdem leitet es `/register/` zur Startseite um; `/login/` bleibt für
die Verwaltung erreichbar.

## Kontaktformular und E-Mail-Weiterleitung

Das Kontaktformular speichert jede gültige Anfrage in der Datenbank und sendet
zusätzlich eine Benachrichtigung an `CONTACT_EMAIL`, beispielsweise
`kontakt@example.com`. Diese Empfängeradresse darf eine Weiterleitung sein.
Die Weiterleitung ersetzt keinen SMTP-Zugang für den Versand durch die Website.
Der oben beschriebene Schalter `ACCOUNT_EMAIL_DELIVERY_ENABLED` und die
SMTP-Konfiguration gelten auch für Kontaktbenachrichtigungen.

`DEFAULT_FROM_EMAIL` muss ein beim SMTP-Anbieter zugelassener Absender sein.
Die Besucheradresse wird als `Reply-To` gesetzt, damit Antworten direkt an
die anfragende Person gehen. `CONTACT_EMAIL` muss im Hosting ausdrücklich auf
die gewünschte Empfangsadresse gesetzt werden; die Beispieladresse der lokalen
Vorlage ist kein zustellbares Ziel. Echte Werte ausschließlich über die
Runtime-Konfiguration des Hostings setzen, niemals in Umgebungsdateien ablegen.

`check_account_mail --connect` prüft die SMTP-Anmeldung.
`check_account_mail --send-test` sendet an den konfigurierten Absender und
prüft deshalb nicht die Kontaktweiterleitung. Für deren Abnahme eine ausdrücklich
freigegebene Testanfrage über das öffentliche Formular absenden und den Eingang
im Zielpostfach einschließlich Spamordner prüfen. Die Formularbestätigung
bestätigt die Speicherung, nicht die E-Mail-Zustellung. Bei einem Versandfehler
bleibt die Anfrage in der Datenbank erhalten.

Für die ausdrücklich beauftragte Mail-Einrichtung auf der Fly-App kann
`python3 scripts/setup_fly_contact_mail.py --recipient kontakt@example.com`
im eigenen Terminal ausgeführt werden. Mit `--sender website@example.com`
lässt sich ein separates sendefähiges IONOS-Postfach verwenden. Der Helfer
fragt dessen Passwort verdeckt ab, prüft zuerst die SMTP-Anmeldung und setzt
die Mail-Secrets gemeinsam auf der festgelegten App. Dabei startet Fly das
bestehende Image neu. Das Passwort wird über eine Pipe übergeben und weder
in Dateien noch in Kommandozeilenargumente geschrieben. Anschließend prüft
der Helfer die Verbindung von Fly aus, ohne eine Nachricht zu senden.

## Datensicherung und Abnahme

`/data` benötigt ein persistentes Volume. Für die SQLite-Konfiguration nur eine
schreibende App-Instanz verwenden, sofern keine zusätzliche Replikationslösung
getestet wurde. Migrationen sichern den vorhandenen Datenbestand vorab.
Zusätzlich `python manage.py backup_db --keep 10` regelmäßig durch den
Hosting-Scheduler ausführen und verschlüsselte Kopien außerhalb des App-Volumes
aufbewahren. Der Befehl erstellt private Dateien mit Modus 0600, prüft die
SQLite-Integrität und veröffentlicht erst danach die fertige Sicherung.
Unvollständige Dateien werden entfernt; ältere Sicherungen werden erst nach
Erfolg rotiert. Der Scheduler
und die externe Sicherung werden durch den Code nicht automatisch eingerichtet.

Zur Wiederherstellungsprobe eine Sicherung in ein getrenntes Testvolume kopieren,
`DB_PATH` auf diese Kopie setzen, `PRAGMA integrity_check` ausführen und die App
mit dieser Datenbank prüfen. Niemals die aktive Datenbank für die Probe ersetzen.
Die automatischen Tests prüfen die Wiederherstellung ausschließlich mit fiktiven
Kontodaten. Die Wiederherstellbarkeit der tatsächlichen Hosting-Sicherung muss
zusätzlich nachgewiesen werden.

Vor Freigabe offen zu prüfen:

- Container-Image bauen und `scripts/check_container.sh IMAGE` ausführen. Der
  Test erstellt und entfernt ausschließlich eigene temporäre Container und Volumes.
- Registrierung, tatsächliche Bestätigungsmail, Login, Passwort-Reset,
  E-Mail-Wechsel und Kontolöschung über den öffentlichen HTTPS-Ursprung testen.
- Mailzustellung, Spamordner und Absenderauthentifizierung beim Mailanbieter prüfen.
- Vorhandene fiktive Impressums- und Datenschutzhinweise für einen Dienst mit
  echten Konten durch freigegebene passende Texte ersetzen. Persönliche Daten
  bleiben entsprechend den Repository-Regeln außerhalb des öffentlichen Quellcodes.
- Scheduler, externe Sicherung, Wiederherstellungsprobe und Fehlerüberwachung
  auf dem konkreten Hosting nachweisen.

Diese Dokumentation veröffentlicht nichts. Eine Freigabe erfolgt erst nach
Abschluss der technischen und betrieblichen Abnahme.
