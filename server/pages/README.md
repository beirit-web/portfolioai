# Datengrenzen des Portfolios

Aktive Modelle in `pages` sind `Project`, `Profile`, `EmailChangeRequest`,
`ChatMessage` mit den Admin-Antworten `ContactReply`, die sieben Modelle der
Wohnungssuche (`Housing…`), `ZweiFaktor` für die Zwei-Faktor-Anmeldung im Admin
und das kurzlebige Anmeldebudget `LoginAttemptBucket`. Anmeldeversuche teilen
sich einen atomaren Datenbankzähler über Portfolio, DeutschLive, Wohnungssuche,
Djangos eingebaute Anmeldung und die lokale Admin-Anmeldung. Die Schlüssel
entstehen als Hash aus der direkten Gegenstellen-Adresse und der Kontoidentität;
weitergeleitete Header ändern das Budget nicht. Eine erfolgreiche Anmeldung setzt
das Budget zurück. Abgelaufene Zähler werden bei späteren Anmeldeversuchen entfernt.

Die folgenden Modelle bleiben nur für bestehende Datenbanken und historische
Migrationen erhalten: `AnonymousClient`, `InterpreterApplication`,
`ServicePrice`, `ChatReply`, `AccountDocument`, `AccountNotice`,
`CallbackRequest`, `Appointment` und `UnavailableDay`. Sie haben keine aktiven
Portfolio-Routen und keine Admin-Registrierung. Einige Regressionstests behalten
fiktive historische Zeilen, um zu prüfen, dass stillgelegte Funktionen nicht
zurückkehren.

Ihre Tabellen und Migrationen nicht bei einem gewöhnlichen Aufräumen entfernen.
Dafür ist eine ausdrückliche Entscheidung über Datenmigration und Export für
bestehende Datenbanken nötig. Zahlungsanbieter sind vollständig entfernt: Die
Zahlungsmodelle `PaymentRequest` und `PayPalPayment`, die Abrechnungs-Endpunkte
von DeutschLive mit ihrem Webhook-Protokoll sowie alle PayPal- und
Stripe-Einstellungen wurden auf ausdrückliche Entscheidung gelöscht (Migrationen
`pages.0058` und `lessons.0016`). Regressionstests prüfen weiterhin, dass keine
Zahlungsroute, keine Einstellung und kein Anbieterlink zurückkehrt.

Tokens der Wohnungssuche und das zusätzliche Anmelde-Cookie von DeutschLive
enthalten einen an das Passwort gebundenen Hash. Eine Passwortänderung macht
frühere Tokens ungültig. Tokens aus der Zeit vor dieser Regel erfordern eine
neue Anmeldung. Das zusätzliche DeutschLive-Cookie verlangt immer auch eine
angemeldete Django-Session.

## Kontoformulare

Die Portfolio-Navigation hat keinen Eintrag für Anmeldung, Registrierung oder
Profil. Kontozugänge gehören zum Kuchen-Shop, zu ENBT Botanic, zur Wohnungssuche
und zu DeutschLive. Sie nutzen dieselbe Benutzerdatenbank; bestehende
Zugangsdaten gelten projektübergreifend.

`account_projects.py` leitet Projektname und Rücklinks aus geprüften lokalen
Projektpfaden ab. Gemeinsame Anmelde-, Registrierungs- und Profilseiten behalten
diesen Kontext. Die Passwort-Wiederherstellung akzeptiert nur bekannte
Anmeldeziele, einschließlich der gemeinsamen Anmeldung mit lokalem
Projekt-Rückweg. Der per E-Mail verschickte Link behält das Ziel auch, wenn er
in einem anderen Browser geöffnet wird. Externe Rücksprung-URLs bleiben
abgelehnt.

`/login/` und `/register/` stellen die gemeinsamen Kontoformulare bereit. Die
Anmeldung akzeptiert die E-Mail-Adresse des Kontos, auch für Konten aus
DeutschLive oder der Wohnungssuche; deren API-Anmeldungen akzeptieren auch
Benutzernamen. E-Mail-Adresse und Benutzername werden ohne Rücksicht auf Groß-
und Kleinschreibung verglichen; mehrdeutige historische Identitäten werden
abgelehnt statt willkürlich zugeordnet. Jede Registrierung muss aktiviert
werden, bevor das Konto aktiv ist, auch bei DeutschLive und der Wohnungssuche.
Beide API-Registrierungen liefern `emailVerificationRequired: true` und
`emailDelivery` (`local`, `console` oder `email`). Außerhalb des lokalen
Aktivierungsmodus senden sie denselben Bestätigungslink. Bis zur Bestätigung
erhalten korrekte Zugangsdaten `email_verification_required`, ohne Token und
ohne angemeldete Session. Scheitert der Mailversand, werden Konto und Profil
zurückgerollt. Eine abgelaufene Bestätigung lässt sich unter
`/email-bestaetigung/` ersetzen. Ungültige oder abgelaufene Bestätigungslinks
führen direkt zu diesem Formular. Anmeldung, Registrierung und erneute
Bestätigung behalten ein geprüftes `next`-Ziel einschließlich Suchparametern und
Fragment, sodass die Bestätigung zur ursprünglichen Anwendung zurückführt.
Externe Ziele und ein Wechsel von HTTPS zu HTTP werden abgelehnt. Nur
Registrierungen, die ausdrücklich auf ihre erste Bestätigung warten, können
Aktivierungslinks anfordern oder nutzen. Die Bestätigung entfernt diese
Markierung; ein deaktiviertes, bereits bestätigtes Konto kann sein Inhaber über
dieses Formular nicht wieder aktivieren. Bestehende inaktive Konten stuft die
Migration nicht automatisch als wartend ein, weil sich der Grund ihrer
Deaktivierung nicht sicher ableiten lässt.

Die Anmeldeseite verlinkt das gemeinsame Formular zur Passwort-Wiederherstellung
(standardmäßig `/password-reset/`). Weil dieser Pfad konfigurierbar ist, holen
auch die beiden Apps den Link vom Server: die Wohnungssuche über
`/wohnungssuche-api/auth/config/`, DeutschLive aus dem Meta-Tag
`deutschlive-password-reset`, den Django beim Ausliefern der Seite einsetzt.
Erst wenn dieser fehlt, etwa im Vite-Entwicklungsserver, nutzen sie
`VITE_PASSWORD_RESET_URL` oder den Alias `password_reset/` unter
`AUTH_URL_PREFIX` (standardmäßig `/auth/password_reset/`). Beide Pfade nutzen
dieselbe Prüfung, denselben Einmal-Token und dieselben Passwortregeln.
Formularfehler bleiben sichtbar, und unbekannte E-Mail-Adressen erhalten dieselbe
neutrale Antwort. Die Einstellungen `PASSWORD_RESET_*` legen Routen,
E-Mail-Vorlagen, Link-Domain, HTTPS und Gültigkeitsdauer fest. Die
Browserprüfungen laufen mit einem vom Standard abweichenden `AUTH_URL_PREFIX`,
damit fest eingebaute Pfade auffallen.

## Gestaltung und Kontrast der Kontoseiten

Kontoformulare, Profilbearbeitung und Bestätigungsseiten teilen sich
`registration/account_shell.html` und `assets/css/account-pages.css`. Texte,
Bedienelemente, Platzhalter, Fehler und gesperrte Zustände nutzen aufeinander
abgestimmte deckende Farbpaare; die dunkle Palette folgt `prefers-color-scheme`.
Andere Projektseiten behalten ihre eigenen Stile.

`npm --prefix frontend run build:accounts` verkleinert dieses Stylesheet; der
normale Frontend-Build enthält diesen Schritt. Das Sitzungs-Zeitlimit, die
Passwort-Knöpfe und der Schutz vor doppeltem Absenden eines Formulars stehen in
`frontend/static-scripts/site/account.ts`.

`pages/account_translations.json` enthält die russischen und ukrainischen
Übersetzungen der Kontotexte; Deutsch ist der Ausgangstext. Vorlagen,
Feldhilfen, Platzhalter, Konsolen-Mails und Statusmeldungen nutzen dasselbe
Wörterbuch. Die Konto-Middleware wählt die Browsersprache und aktiviert auch
Djangos Übersetzungen für die eingebaute Validierung und die Passwortregeln. Die
Tests für vollständige Ausgangstexte und Anfrageabläufe stehen in
`test_account_translations.py`; Browserprüfungen decken außerdem übersetzte
Validierung, Aktivierung, Passwort-Sichtbarkeit und die Zustände beim Absenden
des Kontaktformulars ab.

Die Browserprüfungen messen den Textkontrast in Hell und Dunkel, einschließlich
Feldhilfen, Validierungsfehlern, gesperrter Anmeldung und Aktivierungscodes. Bei
direktem Aufruf laden Kontakt- und DeutschLive-Kontoseiten ihre Formularmodule
vor der ersten Darstellung der App, damit Ladeplatzhalter Fußzeile und
Kontoinhalt nicht verschieben. `form-loading.spec.ts` prüft beide Routen mit
einer absichtlich verzögerten Modulantwort.

## Lokale Aktivierung im Browser

Die öffentliche Beispielkonfiguration setzt `LOCAL_ACCOUNT_ACTIVATION_ENABLED=true`.
Dieser Modus verlangt außerdem `DEBUG=true`, abgeschalteten echten Mailversand,
das Konsolen-Mail-Backend, eine Loopback-Gegenstelle und einen `localhost`- oder
Loopback-Host. Weitergeleitete Header schalten ihn nicht ein. Außerhalb dieser
Bedingungen liefert `/examplemail` 404.

Die Registrierung speichert das inaktive Konto, das gehashte Passwort, die
Einwilligung und das optionale Profilbild in der lokalen Datenbank. `/login/`
zeigt danach ein eigenes Feld für den sechsstelligen Aktivierungscode und sperrt
die Anmeldefelder. `/examplemail` zeigt nur den Code der aktuellen
Browser-Session. Der Code läuft genau 60 Sekunden nach seiner Erstellung ab, wird
mit einer atomaren, bedingten Datenbankänderung einmalig verbraucht und auf
Anforderung durch einen neuen ersetzt. Gleichzeitige Aktivierungen funktionieren
auch mit SQLite. Fünf falsche Codes machen die Aufgabe ungültig. Neuladen des
Postfachs verlängert die Gültigkeit nicht. Die datenbankgestützte Session
speichert diese kurzlebige Beispielnachricht; das Postfach sendet die Header
`no-store` und `noindex`. Für diesen Modus sind weder eine Schemamigration noch
ein eigener Maildienst nötig.

Die Eingabe des Codes aktiviert das Konto und gibt die Felder für E-Mail und
Passwort frei; sie meldet nicht an. Spätere Anmeldungen brauchen nur E-Mail und
Passwort. Eine Registrierung über die Wohnungssuche oder DeutschLive führt zum
selben Aktivierungsformular und danach zurück zu Dashboard beziehungsweise Konto
dieser Anwendung. Die Wohnungssuche erhält ihren passwortgebundenen Token aus der
angemeldeten Session unter `/wohnungssuche-api/account-session/`; eine Abmeldung
dort beendet auch diese gemeinsame Session. Eine lokale Anmeldung ohne
`next`-Ziel öffnet `/profil/`. `/login` leitet auf `/login/` weiter.

Bestehende unbestätigte Konten gelangen in diesen Ablauf, indem sie auf
`/login/` ihre korrekte E-Mail-Adresse und ihr Passwort absenden. Dann erscheint
das Feld für den Aktivierungscode. Ein anderer Browser kann den Beispielcode
weder sehen noch nutzen. Deaktivierte, bereits bestätigte Konten lassen sich über
diesen Ablauf nicht wieder aktivieren.

Die Passwort-Wiederherstellung nutzt dieselbe ausdrückliche Bedingung für den
lokalen Modus. Das normale Formular erzeugt auf der bestehenden Bestätigungsseite
eine zehn Minuten gültige, an den Browser gebundene Nachricht. Es verschickt keine
Mail, auch keine Konsolen-Mail. Ein CSRF-geschützter Knopf übergibt den Token an
Djangos Bestätigungsformular; die erzeugte URL enthält nur den Platzhalter
`set-password`. Der Token nutzt Djangos passwortgebundenes Verfahren in einem
eigenen lokalen Namensraum und ist deshalb im normalen Ablauf per E-Mail nicht
verwendbar. Eine Passwortänderung verbraucht ihn. Ablauf, Deaktivierung des
Kontos oder Verlassen des lokalen Modus verhindern die Nutzung, auch wenn das
Passwortformular schon geöffnet war. Unbekannte, inaktive und unbrauchbare Konten
erhalten eine neutrale Meldung. Eine Wiederherstellung aus der Wohnungssuche führt
zurück zu `/wohnungssuche/login`, aus DeutschLive zu `/deutschlive/account` und
aus den übrigen Projekten zu `/login/` mit ihrem erhaltenen Projekt-Rückweg.

Anmeldung und Registrierung der Wohnungssuche erhalten diese modusabhängigen
Hinweise und die konfigurierten Konto-URLs von `/wohnungssuche-api/auth/config/`.
Diese Antwort ist privat, wird nicht zwischengespeichert und enthält keinen
Aktivierungs- oder Wiederherstellungscode. Korrekte Zugangsdaten eines wartenden
Wohnungssuche-Kontos können denselben lokalen Aktivierungsablauf öffnen wie
`/login/`.

Außerhalb des lokalen Aktivierungsmodus gehen Konto-Mails standardmäßig an die
Konsole; Tokens stehen weder in diesen Seitenantworten noch in den API-Antworten
der Registrierung. Ein echter Versand verlangt ausdrücklich die
Prozesseinstellung `ACCOUNT_EMAIL_DELIVERY_ENABLED=true`, `EMAIL_BACKEND` gleich
`django.core.mail.backends.smtp.EmailBackend` sowie SMTP-Host, Port, Benutzer,
Passwort und `DEFAULT_FROM_EMAIL`. Echte Werte nur über vertrauenswürdige
Prozesskonfiguration setzen; jede Umgebungsdatei in diesem öffentlichen
Arbeitsbereich muss ein fiktives Beispiel bleiben. Die eingecheckten Beispiele
lassen den Versand abgeschaltet. Alte SMTP-Einstellungen allein schalten den
Versand nicht ein, und Zahlungs- und Abrechnungsintegrationen bleiben
abgeschaltet.

## Sicherheit der Kontoformulare und SMTP-Prüfung

Das Löschen eines Kontos verlangt das aktuelle Passwort. Eine GET-Anfrage an
`/logout/` zeigt nur die Bestätigung; erst der CSRF-geschützte POST beendet die
Session. Registrierung, Wiederherstellung und erneute Bestätigung teilen sich
datenbankgestützte Absendelimits über alle ihre Routen-Aliase. Jeder Vorgang
erlaubt fünf Anfragen je Adresse und Gegenstelle in 15 Minuten und höchstens 50
Anfragen je Gegenstelle. Passwortprüfungen für sensible Kontoänderungen haben ein
eigenes Budget von fünf Versuchen. Unbekannte Adressen verbrauchen dasselbe
Wiederherstellungsbudget wie bestehende. Weitergeleitete IP-Header können diese
Limits nicht zurücksetzen. Links zum Zurücksetzen des Passworts übernehmen HTTPS
aus dem konfigurierten `SITE_URL`, auch hinter einem HTTP-Proxy.

Vertrauenswürdige Prozesskonfiguration prüfen, ohne Zugangsdaten offenzulegen:

```sh
python manage.py check_account_mail
python manage.py check_account_mail --connect
```

Der erste Befehl prüft nur lokal. `--connect` prüft die verschlüsselte
SMTP-Anmeldung, ohne eine Nachricht zu senden. Tatsächlicher Versand und Eingang
im Postfach müssen trotzdem über Registrierung und Passwort-Wiederherstellung
geprüft werden. Bevor gemailte Links öffentlich genutzt werden, `SITE_URL` auf
den tatsächlichen öffentlichen HTTPS-Ursprung setzen.

Für einen lokalen Test mit einem bestehenden IONOS-Postfach vom Repository aus
ausführen:

```sh
python3 scripts/run_local_account_mail.py --port 8001
```

Vollständige Postfachadresse und Postfachpasswort im eigenen Terminal eingeben.
Das Skript nutzt `smtp.ionos.de:465` mit implizitem TLS, prüft die Verbindung,
schaltet das Beispielpostfach im Browser ab und führt ausstehende
Datenbankmigrationen aus, bevor Django an Loopback gebunden startet. Eine
bestehende Datenbank wird vor der Migration gesichert; scheitern Sicherung oder
Migration, startet der Server nicht. `--check-only` überspringt
Datenbankvorbereitung und Serverstart. Zugangsdaten bleiben nur im
Arbeitsspeicher des Prozesses; es wird keine Umgebungsdatei geschrieben.
Mail-Links zeigen auf `http://localhost:8001` und funktionieren deshalb nur auf
diesem Rechner. Der Befehl stellt nichts bereit und richtet keinen öffentlichen
Server ein. Mit Ctrl+C beenden. Ohne einen über vertrauenswürdige
Prozesskonfiguration übergebenen `DJANGO_SECRET_KEY` erzeugt er einen temporären
Zufallsschlüssel; ein Neustart macht dann bestehende Sessions und gemailte Links
ungültig, die Konten selbst bleiben in der Datenbank. Die normale
Beispielkonfiguration lässt echte Mails abgeschaltet.

IONOS beschreibt diese Einstellungen in seiner [Übersicht der Mailserver](https://www.ionos.de/hilfe/e-mail/allgemeine-themen/serverinformationen-fuer-imap-pop3-und-smtp/).
Gmail kann über [„Senden als“](https://support.google.com/mail/answer/22370)
zusätzlich den SMTP-Server eines bestehenden Anbieters nutzen; das verlegt die
Domain nicht zu Google Workspace und richtet diese Django-App nicht ein.

Vor der Freigabe kann der Postfachinhaber im eigenen Terminal eine echte
Testmail an das eigene Postfach anfordern:

```bash
python3 scripts/run_local_account_mail.py --check-only --send-test
```

Den Befehl im Repository-Hauptverzeichnis ausführen. Die Passwortabfrage ist
unsichtbar; Zugangsdaten werden nicht gespeichert. Ein erfolgreicher SMTP-Status
ist noch kein Zustellnachweis: Eingang und Spamordner selbst kontrollieren.
Ohne `--send-test` prüft der Starter nur die Anmeldung und verschickt keine
Testnachricht. Für IONOS ist das Passwort des IONOS-Postfachs erforderlich;
ein Gmail-App-Passwort gehört zu einem anderen Mailanbieter. Die Testnachricht
hat den Betreff `Beirit Web: SMTP-Test`. Die Terminalausgabe unterscheidet
Konfigurationsprüfung, SMTP-Anmeldung und Annahme der Nachricht. Bei Fehlern
werden Fehlerart und gegebenenfalls der numerische SMTP-Status genannt;
Passwörter und vollständige Serverantworten werden nicht ausgegeben.
Jeder Testversand nennt außerdem die UTC-Versandzeit und eine eindeutige
`Message-ID`, die auch im Nachrichtenkopf und im Nachrichtentext stehen.
Falls der SMTP-Server die Nachricht annimmt, sie aber in keinem Ordner ankommt,
kann der Postfachinhaber diese Angaben dem Mailanbieter zur Nachverfolgung geben.
Die Mailprüfung und die Vorbereitung der Datenbank führen keine automatische
Admin-Einrichtung aus; die normale Serverkonfiguration bleibt erhalten.
Anschließend den lokalen Server mit `--port 8001` starten und die vollständige
Registrierung, Bestätigung, Anmeldung, Wiederherstellung und Löschung mit einer
eigenen Testadresse durchspielen. Der lokale Test veröffentlicht nichts.
