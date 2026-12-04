"""Add the shared fictional calendar to an existing, separate service demo image."""

from pathlib import Path
import shutil


def apply_calendar(root, assets):
    template = root / "templates/partials/home_main_sections.html"
    text = template.read_text()
    anchor = '  <section id="funktionen"'
    if 'id="terminkalender"' not in text:
        if text.count(anchor) != 1:
            raise ValueError("Expected the service demo functions section exactly once")
        calendar = '''  <section id="terminkalender" class="section home-section home-section--local">
    <service-calendar>
      <h2>{% if initial_lang|slice:':2' == 'ru' %}Календарь встреч{% elif initial_lang|slice:':2' == 'uk' %}Календар зустрічей{% else %}Terminkalender{% endif %}</h2>
    </service-calendar>
  </section>
  <script src="/static/js/service-calendar.js" defer></script>

'''
        text = text.replace(anchor, calendar + anchor, 1)
    replacements = {
        "Kalender und Terminanfragen wurden technisch umgesetzt, sind im Portfolio-Modus jedoch deaktiviert.":
            "Der interaktive Terminkalender zeigt fiktive Verfügbarkeiten und Beispieltermine. Echte Terminanfragen bleiben deaktiviert.",
        "Календарь и заявки были реализованы технически, но в режиме портфолио отключены.":
            "Интерактивный календарь показывает вымышленные свободные часы и примеры встреч. Настоящая запись отключена.",
        "Terminverwaltung historisch implementiert, öffentlich deaktiviert":
            "Interaktiver Demo-Terminkalender ohne echte Buchungen",
        "Управление встречами реализовано исторически, публично отключено":
            "Интерактивный демо-календарь без настоящей записи",
    }
    for before, after in replacements.items():
        text = text.replace(before, after)
    template.write_text(text)
    template.chmod(0o644)
    for directory, name in [("js", "service-calendar.js"), ("css", "service-calendar.css")]:
        for base in ("assets", "staticfiles"):
            destination = root / base / directory / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(assets / name, destination)
            destination.chmod(0o644)
    print("Service demo calendar installed; booking and payment code unchanged.")


if __name__ == "__main__":
    apply_calendar(Path("/code"), Path("/tmp/calendar-demo"))
