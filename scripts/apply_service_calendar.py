"""Add the shared fictional calendar to an existing, separate service demo image."""

from pathlib import Path
import shutil


def apply_calendar(root, assets):
    # Install only the new time-block calendar, not any historical customer data.
    shutil.copytree(assets / "service_calendar", root / "service_calendar", dirs_exist_ok=True)
    settings = root / "config/settings.py"
    content = settings.read_text()
    marker = "# Managed service calendar configuration"
    if marker not in content:
        content += '''\n# Managed service calendar configuration
from service_calendar.paths import safe_admin_path
ADMIN_URL = safe_admin_path(ADMIN_URL)
INSTALLED_APPS = [*INSTALLED_APPS, "service_calendar.apps.ServiceCalendarConfig"]
'''
        settings.write_text(content)
    urls = root / "config/urls.py"
    content = urls.read_text()
    if 'include("service_calendar.urls")' not in content:
        anchor = "urlpatterns = ["
        if content.count(anchor) != 1:
            raise ValueError("Expected one URL patterns list")
        content = content.replace(anchor, anchor + '\n    path("api/calendar-availability/", include("service_calendar.urls")),', 1)
        urls.write_text(content)
    admin_index = root / "templates/admin/index.html"
    if admin_index.exists():
        admin_index.write_text(admin_index.read_text().replace(
            "admin:pages_appointment_changelist", "admin:service_calendar_calendarappointment_changelist",
        ))
    dashboard = root / "pages/templatetags/admin_dashboard.py"
    if dashboard.exists() and '"service_calendar.calendarappointment"' not in dashboard.read_text():
        dashboard.write_text(dashboard.read_text() + '''

# Managed service calendar navigation
MODEL_CONFIG["service_calendar.calendarappointment"] = {
    "section": "scheduling", "subsection": "public_calendar",
    "subsection_label": "Öffentlicher Kalender",
    "subsection_summary": "Terminzeiten pflegen; öffentlich erscheint nur die Verfügbarkeit",
    "entry_summary": "Datum, Beginn und Ende mit einer Stunde Abstand verwalten",
}
''')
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
        'Der interaktive Terminkalender zeigt fiktive Verfügbarkeiten und Beispieltermine. Echte Terminanfragen bleiben deaktiviert.':
            'Der interaktive Terminkalender zeigt nur die fiktive Verfügbarkeit nach dem letzten Termin mit einer Stunde Abstand. Echte Terminanfragen bleiben deaktiviert.',
        'Интерактивный календарь показывает вымышленные свободные часы и примеры встреч. Настоящая запись отключена.':
            'Интерактивный календарь показывает только вымышленное свободное время через час после последней встречи. Настоящая запись отключена.',
        "Kalender und Terminanfragen wurden technisch umgesetzt, sind im Portfolio-Modus jedoch deaktiviert.":
            "Der interaktive Terminkalender zeigt nur die fiktive Verfügbarkeit nach dem letzten Termin mit einer Stunde Abstand. Echte Terminanfragen bleiben deaktiviert.",
        "Календарь и заявки были реализованы технически, но в режиме портфолио отключены.":
            "Интерактивный календарь показывает только вымышленное свободное время через час после последней встречи. Настоящая запись отключена.",
        "Terminverwaltung historisch implementiert, öffentlich deaktiviert":
            "Interaktiver Demo-Terminkalender ohne echte Buchungen",
        "Управление встречами реализовано исторически, публично отключено":
            "Интерактивный демо-календарь без настоящей записи",
    }
    for before, after in replacements.items():
        text = text.replace(before, after)
    text = text.replace("fiktive Verfügbarkeit nach dem letzten Termin", "Verfügbarkeit nach dem letzten eingetragenen Termin")
    text = text.replace("вымышленное свободное время через час после последней встречи", "свободное время через час после последней добавленной встречи")
    template.write_text(text)
    template.chmod(0o644)
    # The script loads its stylesheet from its own folder.
    for name in ("service-calendar.js", "service-calendar.css"):
        for base in ("assets", "staticfiles"):
            destination = root / base / "js" / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(assets / name, destination)
            destination.chmod(0o644)
    print("Admin path repaired and managed calendar installed; payment code unchanged.")


if __name__ == "__main__":
    apply_calendar(Path("/code"), Path("/tmp/calendar-demo"))
