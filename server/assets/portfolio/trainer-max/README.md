# Trainer Max

Landingpage für einen erfundenen Fitness- und Boxtrainer auf Russisch,
Ukrainisch, Deutsch und Englisch.
Die Anmeldung stellt eine Telegram-Nachricht zusammen; ihre Logik ist in Python
geschrieben und läuft mit PyScript und MicroPython im Browser. Preise nennt die
Demo bewusst nicht. Name, Erfolge, Impressum und Kontaktdaten sind erfunden: Die Telefonnummer stammt aus
dem für Film und Fernsehen reservierten Bereich 030 23125, `trainer-max.example`
ist eine reservierte Beispieldomain, der Telegram-Name `trainer_max_example`
war bei der Erstellung nicht vergeben, und die Seite ist mit `noindex` markiert.

Aufruf im gemeinsamen Server: `/static/portfolio/trainer-max/index.html`

## Sprachen

`index.html` ist die russische Originalseite und die einzige, die von Hand
bearbeitet wird. `uk.html`, `de.html` und `en.html` erzeugt

```sh
python3 scripts/build_trainer_max_languages.py
```

aus ihr; die Übersetzungen stehen in diesem Skript. Fehlt für einen russischen
Text die Übersetzung, bricht das Skript ab und nennt ihn. Ein Test in
`server/pages/tests/test_projects.py` meldet Sprachseiten, die nicht mehr zur
russischen Seite passen. Impressum und Datenschutzerklärung bleiben auf allen
Seiten deutsch und stehen deshalb einmal in eigenen Dateien
(`impressum.html`, `datenschutz.html`), auf die alle Sprachseiten verlinken. Die
Gestaltung aller Seiten liegt gemeinsam in `styles.css`.

## Python erst beim Formular

Nur die Anmeldung braucht Python. `load-python.js` lädt PyScript und MicroPython
deshalb erst, wenn das Formular in die Nähe des sichtbaren Bereichs kommt. Bis
dahin ist „Собрать сообщение“ gesperrt und die Statuszeile zeigt das Laden an.

## Sicherheitsrichtlinie

Alle Dateien kommen vom eigenen Server. PyScript braucht WebAssembly und baut
beim Start kleine Funktionen aus Text; deshalb ergänzt
`CONTENT_SECURITY_POLICY_PYSCRIPT_PATHS` in `server/config/settings.py` nur für
diesen Ordner `'wasm-unsafe-eval'` und `'unsafe-eval'` in `script-src`. Alle
anderen Seiten behalten die strenge Richtlinie.

## Herkunft und Lizenzen

| Bestandteil | Herkunft | Lizenz |
| --- | --- | --- |
| `vendor/pyscript/` | `@pyscript/core` 0.7.31, unverändert bis auf die entfernten Verweise auf nicht mitgelieferte Source-Maps, ohne den Zip-Entpacker (die Demo lädt keine Pakete) und ohne Editor (CodeMirror) und Terminal (xterm), die PyScript nur für `py-editor` und `terminal` nachlädt | [Apache-2.0](vendor/pyscript/LICENSE) |
| `vendor/micropython/` | `@micropython/micropython-webassembly-pyscript` 1.28.0-6 | [MIT](vendor/micropython/LICENSE) |
| `fonts/oswald-*`, `fonts/inter-*` | Oswald und Inter | [OFL 1.1](fonts/OFL-Oswald.txt), [OFL 1.1](fonts/OFL-Inter.txt) |
| `trainer.webp`, `og-image.jpg` | Foto von Samuel Girven, Unsplash | Unsplash-Lizenz |
| `photos/gym-floor*.webp` | [Fitness Center Equipment](https://commons.wikimedia.org/wiki/File:Fitness_Center_Equipment.jpg) von Teddyhtsai, Wikimedia Commons, auf 4:3 zugeschnitten | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `photos/gym-partner*.webp` | [Health1](https://commons.wikimedia.org/wiki/File:Health1.jpg) von Wesam elzokm, Wikimedia Commons, auf 4:3 zugeschnitten; der Ausschnitt steht ebenfalls unter CC BY-SA 4.0 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `photos/gym-weights*.webp` | [Weight training gear](https://commons.wikimedia.org/wiki/File:Weight_training_gear_(23673556034).jpg) von StockyPics, Wikimedia Commons, auf 4:3 zugeschnitten | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `photos/gym-cardio*.webp` | [Gym Fitness Center](https://commons.wikimedia.org/wiki/File:Gym_Fitness_Center_(22370915258).jpg) von Carl Lender, Wikimedia Commons, auf 4:3 zugeschnitten | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
