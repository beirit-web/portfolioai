# Beirit Backstube

Django-Storefront unter `/shop/` in der bestehenden App `shop`.
Die alte URL `/static/portfolio/online-shop/index.html` leitet dorthin weiter.
Die Storefront verwendet Django-Templates; die bisherigen Produktbilder bleiben
erhalten.

## Lokal starten

Installation und gemeinsamer Serverstart stehen in der
[Hauptanleitung](../../README.md#lokal-starten).

Aufruf: <http://localhost:8000/shop/>. Produkte und Anfragen werden über den
bestehenden Django-Admin gepflegt. Die erste Shop-Migration legt acht
Beispielprodukte an. Migration `0003` ergänzt sieben ganze Kuchen und sieben
Torten mit eigenen Bildern: insgesamt 22 Artikel. Die neue Kategorie `Kuchen`
unterscheidet ganze Kuchen von Kuchenstücken. Bestehende Produkte und
Bestellungen bleiben bei der
Umstellung erhalten. Die Portfolio-Migration ändert die bisherige Demo-URL;
eigene Beschreibungstexte werden nicht überschrieben.

Migration `0005` ordnet die beiden ursprünglichen Beispielprodukte
Himbeer-Cheesecake und Karotten-Walnuss-Kuchen der Kategorie Kuchen zu.
Die Suche erkennt Kategoriebegriffe wie „Kuchen“, „Torte“ und „Torten“
unabhängig von Groß- und Kleinschreibung. Weitere Wörter grenzen die Treffer
innerhalb dieser Kategorie ein, etwa „Schoko Torte“. Ein ausdrücklich
gewählter Kategoriefilter bleibt verbindlich; widersprüchliche Kategorien
liefern keine Treffer. Auch beim Wechsel der Sortierung bleiben Kategorie
und Suchtext erhalten.

Das Filtersymbol öffnet Kategorie und Sortierung. Mit JavaScript werden diese
sofort übernommen, Suchtexte nach 350 ms Tipp-Pause. Die Ergebnisse ändern sich
ohne Seitenneuladen. Veraltete Anfragen werden abgebrochen. Die Auswahl bleibt
in `localStorage` unter `beirit:shop:filters:v1` für diesen Browser erhalten,
auch nach Produktbesuchen oder Neuladen. Explizite Filter in einer URL ersetzen
die gespeicherte Auswahl; „Alle Produkte“ und „Filter zurücksetzen“ löschen sie.
Ohne JavaScript bleiben die sichtbaren Filter als normales GET-Formular nutzbar.
Aus Suchwörtern erkannte Kategorien werden nicht als ausdrücklich gewählte
Kategoriefilter gespeichert, damit ein neuer Suchtext die alte Suche ersetzt.

Die 14 neuen Produktbilder liegen unter `static/shop/products/` und wurden mit
dem eingebauten Bildgenerator erstellt. Promptset und Bildzuordnung sind dort
in `README.md` dokumentiert. Bilder, Preise, Zutaten und Allergene sind
Beispieldaten, keine verifizierten Angaben eines Lebensmittelbetriebs.

Die Auslieferung nutzt kleinere WebP-Kandidaten für Katalog, Produktdetails
und Warenkorb. Originaldateien und gespeicherte Bild-URLs bleiben erhalten;
eigene Bild-URLs ohne Kandidaten werden unverändert ausgegeben. Kandidaten
und das zugehörige Manifest lassen sich reproduzierbar neu erstellen:

```bash
# vom Repository-Verzeichnis, mit Pillow in der vorhandenen Umgebung
server/.venv/bin/python server/shop/scripts/build_responsive_images.py
```

Der dekorative Tischhintergrund wird erst für Karten nahe dem sichtbaren Bereich
berechnet und nur bei geänderten Abmessungen oder einer neuen Bildquelle erneuert.

## Funktionen und Daten

- Sortiment: Suche, Kategorien, Sortierung, Produktdetails und lokale Fotos.
- Warenkorb: in der Django-Session gespeichert, bleibt beim Neuladen erhalten.
  Er ist browserbezogen und wird nicht zwischen Geräten synchronisiert.
- Mengen: 1 bis 20 je Artikel, maximal 20 verschiedene Artikel. Entfernen ist
  eine eigene Aktion. Unverfügbare Artikel blockieren die Anfrage.
- Anfrage: Kontakt, Wunschdatum, Abholung oder lokale Lieferung mit Adresse.
  Das Datum muss die größte Vorlaufzeit im Warenkorb berücksichtigen und
  darf höchstens ein Jahr in der Zukunft liegen.
- Preise und Liefergebühr stammen vom Server. `services.DELIVERY_FEES` ist
  die gemeinsame Konfiguration für HTML, API und Vorschau im Browser.
- Anfrage und Positionen werden atomar gespeichert. Namen und Preise werden
  als Momentaufnahme übernommen; spätere Produktänderungen ändern sie nicht.
- Ein sessiongebundener UUID-Schlüssel schützt vor wiederholter Speicherung
  derselben Anfrage. Die zufallsbasierte Anfragenummer verwendet keinen Zähler.
- Gastanfragen sind erlaubt. Ihre Bestätigung ist nur in der erstellenden
  Session verfügbar. Angemeldete Nutzer haben eine private Anfragehistorie;
  die Bestellnummer alleine berechtigt nicht zum Lesen.
- Alte Bestellungen ohne Eigentümer werden keinem Konto anhand seiner
  E-Mail-Adresse zugeordnet; sie bleiben im Admin verfügbar.
- Wird ein Konto gelöscht, bleibt die Anfrage erhalten und verliert die
  Kontozuordnung (`SET_NULL`). Sie unterliegt danach derselben Aufbewahrung wie
  eine Gastanfrage.
- Gastanfragen samt Positionen werden nach 30 Tagen bei der nächsten gültigen
  Anfrage entfernt. Anfragen mit einer bestehenden Kontozuordnung bleiben erhalten.
  `SHOP_GUEST_RETENTION_DAYS` steuert die Aufbewahrung in Django-Settings.
- HTML- und API-Anfragen teilen atomare Datenbankzähler: standardmäßig maximal
  fünf Anfragen pro Session und 20 pro direkter IP-Adresse innerhalb einer Stunde.
  Weitergeleitete IP-Header verändern das Budget nicht. Wiederholungen einer bereits
  gespeicherten Anfrage verbrauchen kein weiteres Budget. Bei erschöpftem Budget
  folgt HTTP 429 mit `Retry-After`.

Die Django-Settings `SHOP_SESSION_SUBMISSION_LIMIT`, `SHOP_IP_SUBMISSION_LIMIT`
und `SHOP_SUBMISSION_WINDOW_SECONDS` passen diese Demo-Limits an. Die Zähler
enthalten nur gehashte Schlüssel; abgelaufene Zähler werden ebenfalls bereinigt.
Für eine lokale Demo ohne weitere Anfragen kann die Bereinigung manuell laufen:

```bash
server/.venv/bin/python server/manage.py cleanup_shop_demo --dry-run
server/.venv/bin/python server/manage.py cleanup_shop_demo
# Optional andere Aufbewahrung, zwischen 1 und 3650 Tagen:
server/.venv/bin/python server/manage.py cleanup_shop_demo --days 60 --dry-run
```

Die Admin-Ansicht erlaubt Statuspflege, aber keine manuellen Änderungen an
Mengen und Preispositionen, die nicht mit der gespeicherten Summe übereinstimmen.
Die wichtigsten Einkaufs- und Anfrageabläufe funktionieren ohne JavaScript.

## API

Die vorhandenen Endpunkte bleiben unter `/api/shop/`. Schreibzugriffe sind jetzt
CSRF-geschützt; die alte CSRF-Ausnahme wurde entfernt. Externe Clients müssen
Cookie und Token weiterreichen. Kein Endpunkt liefert eine fremde Bestellhistorie.

1. `GET /api/shop/products/` liefert `products`, `checkoutToken` und setzt ein
   CSRF-Cookie. Session-Cookie für den folgenden POST beibehalten.
2. `POST /api/shop/orders/` sendet JSON sowie den Header `X-CSRFToken`.
   `requestKey` enthält den `checkoutToken` aus dem ersten Schritt.

```json
{
  "requestKey": "<checkoutToken>",
  "customer": {"name": "Erika Beispiel", "email": "erika@example.test"},
  "deliveryMethod": "pickup",
  "requestedDate": "<ISO-Datum mit ausreichendem Vorlauf>",
  "items": [{"productId": 1, "quantity": 2}],
  "note": "Ohne Schriftzug"
}
```

Bei `local_delivery` sind `deliveryAddress`, `postalCode` und `city` erforderlich.
Unbekannte Artikel und ungültige Mengen führen zur Ablehnung der gesamten
Anfrage; es wird nichts stillschweigend entfernt oder auf 20 gekürzt.
Neue Anfrage: HTTP 201. Autorisierte Wiederholung: HTTP 200 mit gleicher Nummer.
Validierungsfehler: HTTP 400. Demo-Limit erreicht: HTTP 429 mit `Retry-After`.
Der Schlüssel ist nach erfolgreicher Speicherung
verbraucht; für eine neue Anfrage erneut den Produktkatalog abrufen.

## Prüfungen und Werkzeuge

Der [gemeinsame Prüflauf](../../docs/checks.md) beschreibt die regulären
Prüfgruppen. Für die gezielte Backendprüfung und den optionalen Shop-Browsercheck:

```bash
# server
.venv/bin/python manage.py test shop botanic contracts pages.tests.test_projects

# frontend, bei laufendem lokalem Django-Server
npx tsx scripts/check-shop.ts
```

Der Browsercheck prüft Gastanfrage, Login, Historie, Mengen, Lieferadresse,
Validierung, wiederholtes Absenden und Nutzung ohne JavaScript. Sechs Ansichten
werden auf zehn Bildschirmgrößen von 280 bis 3840 Pixeln und zusätzlich
mit 2560 Pixeln bei 1,5-facher sowie 1920 Pixeln bei doppelter Pixeldichte
geprüft, einschließlich QHD und 4K.
Das Sortiment erweitert ab 1600 Pixeln seine
Arbeitsfläche; Full HD nutzt fünf, QHD sechs und 4K acht Kartenspalten.
Warenkorb und Formulare behalten ihre kompakte Breite.
Screenshots: `runtime/shop-checks/screenshots/` ab Repository-Stamm.
Optional: `SHOP_BASE_URL` für einen lokalen HTTP(S)-Ursprung und
`SHOP_SCREENSHOT_DIR` für einen anderen Ausgabeordner setzen. Relative
Ausgabepfade beziehen sich auf den Repository-Stamm.
Nur gegen eine lokale Entwicklungsdatenbank verwenden. Testkonto und Testanfragen
werden beim Abschluss entfernt; hartes Prozessabbrechen kann Reste hinterlassen.
Vorhandene Produkte werden dabei nicht verändert.

`build-shop-icons.ts` erzeugt aus `frontend/` den eingecheckten Lucide-Sprite
bei Icon-Änderungen. Die gemeinsamen
[Frontend-Builds](../../docs/architecture.md#vom-quellcode-zur-ausgelieferten-seite)
sind in der Architektur beschrieben.

## Grenzen

Es handelt sich um einen gespeicherten Anfrageshop, nicht um einen freigeschalteten
Zahlungs-Checkout. Keine Abbuchung, keine automatische E-Mail, keine automatische
Liefer- oder Terminzusage, keine Bestandsreservierung und keine Rechnungserstellung.
Gastbestätigungen sind an die Lebensdauer der bestehenden Session gebunden.

Vor echtem öffentlichem Betrieb fehlen insbesondere reale Anbieter-/Abholdaten,
geprüfte Produktangaben und Fotos, Liefergebiet, Produktionskapazität,
Abrufschutz über die Demo-Anfragelimits hinaus, Benachrichtigungen und die
betrieblichen Checkout-Texte. Die Demo-Aufbewahrung ersetzt keine für einen
echten Betrieb festgelegten Aufbewahrungsfristen.
Die Beispieldaten sind keine geprüften Angaben zu tatsächlich verkauften Lebensmitteln.
Zahlungsintegration und betriebliche Anforderungen sind separate Ausbauschritte.
