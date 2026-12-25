"""E-Mails an Besucher mit Terminanfrage: die Antwort des Inhabers und die automatische Eingangsbestätigung."""

from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from .brand_mail import LANGUAGE_BRAND, language_logo
from .models import CalendarRequest
from .reply_mail import Reply

WEEKDAYS = {"de": ("Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"), "ru": ("пн", "вт", "ср", "чт", "пт", "сб", "вс")}
REQUEST_LABELS = {
    "de": {"subject": "Ihre Terminanfrage für {day}", "day": "Wunschtag", "time": "Wunschzeit ab", "format": "Gesprächsform",
           "formats": {"person": "Persönlich", "phone": "Telefonisch", "online": "Online"}},
    "ru": {"subject": "Ваша заявка на встречу: {day}", "day": "Желаемый день", "time": "Время с", "format": "Формат встречи",
           "formats": {"person": "Лично", "phone": "По телефону", "online": "Онлайн"}},
}
CONFIRMATION = {
    "de": {
        "subject": "Eingangsbestätigung: Ihre Terminanfrage für {day}",
        "body": "vielen Dank, Ihre Terminanfrage ist bei mir angekommen.\n\n"
                "Die Anfrage ist unverbindlich. Der Termin steht erst fest, wenn ich ihn per E-Mail bestätige.\n\n"
                "Wenn sich etwas ändert oder Sie den Termin nicht mehr benötigen, antworten Sie einfach auf diese E-Mail.",
        "labels": {"zitat": "Ihre Anfrage vom {date}",
                   "fusszeile": "Diese E-Mail wurde automatisch gesendet. Wenn die Anfrage nicht von Ihnen stammt, "
                             "können Sie sie ignorieren."},
    },
    "ru": {
        "subject": "Ваша заявка получена: {day}",
        "body": "Спасибо, я получил Вашу заявку на встречу.\n\n"
                "Заявка ни к чему Вас не обязывает. Встреча считается назначенной только после моего подтверждения "
                "по электронной почте.\n\n"
                "Если что-то изменилось или встреча больше не нужна, просто ответьте на это письмо.",
        "labels": {"zitat": "Ваша заявка от {date}",
                   "fusszeile": "Это письмо отправлено автоматически. Если заявку отправили не Вы, просто не обращайте "
                             "на него внимания."},
    },
}
# Niemand soll mit dem Formular fremde Postfächer füllen können.
CONFIRMATIONS_PER_DAY = 3


def _language(entry):
    return entry.language if entry.language in REQUEST_LABELS else "de"


def _day(entry):
    return f"{WEEKDAYS[_language(entry)][entry.date.weekday()]}, {entry.date:%d.%m.%Y}"


def calendar_reply(entry):
    """Was die Antwort des Inhabers aus der Administration über eine Anfrage wissen muss."""
    lang = _language(entry)
    labels = REQUEST_LABELS[lang]
    return Reply(
        recipient=entry.email, name=entry.name, lang=lang,
        default_subject=labels["subject"].format(day=_day(entry)), brand=LANGUAGE_BRAND,
        received=timezone.localtime(entry.created_at).strftime("%d.%m.%Y"),
        quote_rows=[(labels["day"], _day(entry)), (labels["time"], f"{entry.time:%H:%M}"),
                    (labels["format"], labels["formats"].get(entry.format, entry.format))],
        quote_text=entry.message, logo=language_logo, logo_preview_url="/apple-touch-icon.png",
    )


def confirm_visitor(entry):
    """Bestätigt dem Besucher den Eingang der Anfrage; True, wenn die E-Mail übergeben wurde.

    Die Adresse ist nicht geprüft, deshalb wiederholt die Mail weder Name noch Nachricht:
    sonst könnte das Formular Fremden beliebigen Text im Namen des Inhabers schicken.
    """
    if not (getattr(settings, "CONTACT_EMAIL", "") and getattr(settings, "EMAIL_HOST", "")):
        return False
    since = timezone.now() - timedelta(days=1)
    if CalendarRequest.objects.filter(email__iexact=entry.email, created_at__gte=since).count() > CONFIRMATIONS_PER_DAY:
        return False
    text = CONFIRMATION[_language(entry)]
    reply = calendar_reply(entry)
    reply.name = reply.quote_text = ""
    reply.label_changes = text["labels"]
    # Verhindert, dass Abwesenheitsnotizen auf eine automatische Mail antworten.
    reply.headers = {"Auto-Submitted": "auto-replied"}
    return reply.send(text["subject"].format(day=_day(entry)), text["body"])
