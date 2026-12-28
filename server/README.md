# Gemeinsamer Portfolio-Server

![Python, Django und SQLite](../docs/images/server-technologies.svg)

Django stellt Portfolio, Konten, Kontaktformular und die Demos bereit. Es gibt
keine zusätzlich zu startenden Projekt-Backends.

## Aufbau

```mermaid
flowchart LR
    Browser["Browser: Portfolio und Demos"] --> Django["Gemeinsamer Django-Server"]
    Builds["Drei Vite-Builds"] --> Assets["JavaScript und CSS"]
    Assets --> Django
    Django <--> SQLite[("SQLite")]
```

Installation, Frontend-Builds und gemeinsamer Serverstart stehen in der
[Hauptanleitung](../README.md#lokal-starten). Die
[Architektur](../docs/architecture.md) beschreibt Anwendungen, Routen und
Datenhaltung; die [Prüfanleitung](../docs/checks.md) erklärt die Backendtests.

## Lokale Konfiguration

Die lokale Konfiguration liest nur die optionale, ignorierte Datei
`server/.env.local`; `DJANGO_ENV_FILE` kann stattdessen eine andere Datei nennen,
etwa die Beispielvorlage für Tests. Die [Beispielvorlage](.env.example)
dokumentiert die Variablen. Bereits gesetzte Prozessvariablen haben bei demselben
Variablennamen Vorrang vor der Datei, auch für Datenpfade. Lokale Overrides verwenden dieselben Variablennamen wie
die Beispielvorlage.
`ALLOWED_HOSTS` gilt ebenfalls bei `DEBUG=True`; zusätzliche lokale Hostnamen
oder LAN-Adressen werden in `server/.env.local` ausdrücklich zu `ALLOWED_HOSTS`
hinzugefügt. Für Zugriffe aus dem lokalen Netzwerk muss der Entwicklungsserver
auf `0.0.0.0:8000` lauschen. Nach Änderungen an Umgebungsdateien den Server
vollständig beenden und neu starten, damit der Autoreloader keine alten Werte
weiterverwendet.

Für Musterdaten und
deaktivierte Integrationen gelten die
[Portfolio-Grenzen](../README.md#musterdaten-und-grenzen).

Der eigene Servercode steht unter der [MIT-Lizenz](LICENSE).
Die [Drittlizenzen](../docs/licenses/README.md) gelten für übernommene Bestandteile.
