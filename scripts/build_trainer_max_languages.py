#!/usr/bin/env python3
"""Build the Ukrainian, German and English Trainer Max pages from the Russian one.

The Russian page (index.html) stays the only hand-edited source. Each Russian
text passage, wherever it stands (visible text, attributes, structured data or
the page's Python), is looked up in TRANSLATIONS; a passage without a
translation stops the build, so a new sentence on the Russian page cannot
slip unnoticed into the other languages. Run with --check to only compare.
"""

import argparse
from pathlib import Path
import re
import sys


ROOT = Path(__file__).resolve().parent.parent
DEMO = ROOT / "server/assets/portfolio/trainer-max"
SITE = "https://trainer-max.example/"
LANGUAGES = {
    # code: (file, Open Graph locale, fonts to preload)
    "uk": ("uk.html", "uk_UA", "cyrillic"),
    "de": ("de.html", "de_DE", "latin"),
    "en": ("en.html", "en_GB", "latin"),
}
CYRILLIC = "А-Яа-яЁёІіЇїЄєҐґ’"
# A passage is a run of text between tags or quotes that contains Cyrillic.
PASSAGE = re.compile(rf"[^<>\"]*[{CYRILLIC}][^<>\"]*")
HEADER = (
    "<!-- Generated from index.html by scripts/build_trainer_max_languages.py."
    " Edit the Russian page and the translations there, then run the script. -->\n"
)

# Russian passage (whitespace collapsed): (Ukrainian, German, English)
TRANSLATIONS = {
    # Head, social preview and structured data
    "Персональный тренер в Хельмштедте: фитнес и бокс на русском | Тренер Макс": (
        "Персональний тренер у Гельмштедті: фітнес і бокс українською | Тренер Макс",
        "Personal Trainer in Helmstedt: Fitness und Boxen auf Russisch und Ukrainisch | Trainer Max",
        "Personal trainer in Helmstedt: fitness and boxing in Russian and Ukrainian | Trainer Max",
    ),
    "Персональные и групповые тренировки, фитнес и бокс на русском и украинском языке. Хельмштедт, Брауншвейг, Вольфсбург. Запишись на пробную тренировку.": (
        "Персональні та групові тренування, фітнес і бокс українською та російською мовою. Гельмштедт, Брауншвейг, Вольфсбург. Запишись на пробне тренування.",
        "Personal- und Gruppentraining, Fitness und Boxen auf Russisch und Ukrainisch. Helmstedt, Braunschweig, Wolfsburg. Melde dich zum Probetraining an.",
        "Personal and group training, fitness and boxing in Russian and Ukrainian. Helmstedt, Braunschweig, Wolfsburg. Book a trial session.",
    ),
    "Тренер Макс": ("Тренер Макс", "Trainer Max", "Trainer Max"),
    "Персональный тренер в Хельмштедте: фитнес и бокс на русском": (
        "Персональний тренер у Гельмштедті: фітнес і бокс українською",
        "Personal Trainer in Helmstedt: Fitness und Boxen auf Russisch und Ukrainisch",
        "Personal trainer in Helmstedt: fitness and boxing in Russian and Ukrainian",
    ),
    "Персональные и групповые тренировки, фитнес и бокс на русском и украинском. Хельмштедт, Брауншвейг, Вольфсбург.": (
        "Персональні та групові тренування, фітнес і бокс українською та російською. Гельмштедт, Брауншвейг, Вольфсбург.",
        "Personal- und Gruppentraining, Fitness und Boxen auf Russisch und Ukrainisch. Helmstedt, Braunschweig, Wolfsburg.",
        "Personal and group training, fitness and boxing in Russian and Ukrainian. Helmstedt, Braunschweig, Wolfsburg.",
    ),
    "Персональный тренер Макс в спортзале": (
        "Персональний тренер Макс у спортзалі",
        "Personal Trainer Max im Fitnessstudio",
        "Personal trainer Max in the gym",
    ),
    "Макс Мустерман – персональный тренер": (
        "Макс Мустерман – персональний тренер",
        "Max Mustermann – Personal Trainer",
        "Max Mustermann – personal trainer",
    ),
    "Персональные и групповые тренировки, фитнес и бокс на русском и украинском языке в Хельмштедте, Брауншвейге и Вольфсбурге.": (
        "Персональні та групові тренування, фітнес і бокс українською та російською мовою в Гельмштедті, Брауншвейгу та Вольфсбурзі.",
        "Personal- und Gruppentraining, Fitness und Boxen auf Russisch und Ukrainisch in Helmstedt, Braunschweig und Wolfsburg.",
        "Personal and group training, fitness and boxing in Russian and Ukrainian in Helmstedt, Braunschweig and Wolfsburg.",
    ),
    "Персональные тренировки": ("Персональні тренування", "Personal Training", "Personal training"),
    "Групповые занятия": ("Групові заняття", "Gruppentraining", "Group classes"),
    "Бокс": ("Бокс", "Boxen", "Boxing"),
    "Пробная тренировка": ("Пробне тренування", "Probetraining", "Trial session"),
    "Макс Мустерман": ("Макс Мустерман", "Max Mustermann", "Max Mustermann"),
    "Персональный тренер по фитнесу и боксу": (
        "Персональний тренер з фітнесу та боксу",
        "Personal Trainer für Fitness und Boxen",
        "Personal trainer for fitness and boxing",
    ),
    "Персональный тренер с медалями и многолетним опытом в боксе и фитнесе. Тренирует на русском и украинском языке.": (
        "Персональний тренер із медалями та багаторічним досвідом у боксі й фітнесі. Тренує українською та російською мовою.",
        "Personal Trainer mit Medaillen und langjähriger Erfahrung im Boxen und Fitness. Trainiert auf Russisch und Ukrainisch.",
        "Personal trainer with medals and many years of experience in boxing and fitness. Trains in Russian and Ukrainian.",
    ),
    "Фитнес": ("Фітнес", "Fitness", "Fitness"),
    "Функциональный тренинг": ("Функціональний тренінг", "Funktionelles Training", "Functional training"),
    "Золото, открытый турнир по боксу, Брауншвейг, 2019": (
        "Золото, відкритий турнір із боксу, Брауншвейг, 2019",
        "Gold, offenes Boxturnier, Braunschweig, 2019",
        "Gold, open boxing tournament, Braunschweig, 2019",
    ),
    "Кубок клуба по боксу, Вольфсбург, 2021": (
        "Кубок клубу з боксу, Вольфсбург, 2021",
        "Vereinspokal im Boxen, Wolfsburg, 2021",
        "Club boxing cup, Wolfsburg, 2021",
    ),
    "Лицензия фитнес-тренера B": ("Ліцензія фітнес-тренера B", "Fitnesstrainer-B-Lizenz", "Fitness trainer licence B"),
    # Frequently asked questions (visible block and structured data)
    "Нужен ли опыт, чтобы начать?": (
        "Чи потрібен досвід, щоб почати?",
        "Brauche ich Erfahrung, um anzufangen?",
        "Do I need experience to start?",
    ),
    "Нет. Многие приходят с нуля. На первой тренировке я смотрю твою форму и подбираю нагрузку под твой уровень.": (
        "Ні. Багато хто приходить з нуля. На першому тренуванні я дивлюся на твою форму й підбираю навантаження під твій рівень.",
        "Nein. Viele fangen bei null an. Im ersten Training schaue ich mir deine Form an und passe die Belastung an dein Niveau an.",
        "No. Many people start from scratch. In the first session I look at your fitness and set the load to match your level.",
    ),
    "Где проходят тренировки?": ("Де проходять тренування?", "Wo wird trainiert?", "Where does training take place?"),
    "В Хельмштедте, Брауншвейге и Вольфсбурге: в зале «Пример-Фитнес», Musterstraße 1, Helmstedt, летом также на свежем воздухе в парке. Место обсудим при записи.": (
        "У Гельмштедті, Брауншвейгу та Вольфсбурзі: у залі «Приклад-Фітнес», Musterstraße 1, Helmstedt, улітку також на свіжому повітрі в парку. Місце обговоримо під час запису.",
        "In Helmstedt, Braunschweig und Wolfsburg: im Studio „Beispiel-Fitness“, Musterstraße 1, Helmstedt, im Sommer auch draußen im Park. Den Ort besprechen wir bei der Anmeldung.",
        "In Helmstedt, Braunschweig and Wolfsburg: at the “Example Fitness” gym, Musterstraße 1, Helmstedt, and in summer also outdoors in the park. We agree on the place when you sign up.",
    ),
    "На каком языке проходят тренировки?": (
        "Якою мовою проходять тренування?",
        "In welcher Sprache wird trainiert?",
        "What language is the training in?",
    ),
    "На русском или украинском, как тебе удобнее. При желании можно и на немецком.": (
        "Українською або російською, як тобі зручніше. За бажанням можна й німецькою.",
        "Auf Russisch oder Ukrainisch, wie es dir lieber ist. Auf Wunsch auch auf Deutsch.",
        "In Russian or Ukrainian, whichever suits you. German is possible on request.",
    ),
    "Что взять с собой?": ("Що взяти з собою?", "Was soll ich mitbringen?", "What should I bring?"),
    "Спортивную одежду, чистую обувь для зала, воду и полотенце. Для бокса пригодятся бинты, если они у тебя есть.": (
        "Спортивний одяг, чисте взуття для залу, воду й рушник. Для боксу знадобляться бинти, якщо вони в тебе є.",
        "Sportkleidung, saubere Hallenschuhe, Wasser und ein Handtuch. Fürs Boxen helfen Bandagen, falls du welche hast.",
        "Sportswear, clean indoor shoes, water and a towel. For boxing, hand wraps help if you have them.",
    ),
    "Как записаться?": ("Як записатися?", "Wie melde ich mich an?", "How do I sign up?"),
    "Заполни форму ниже и отправь готовое сообщение в Telegram или просто позвони по номеру +49 30 23125 042.": (
        "Заповни форму нижче й надішли готове повідомлення в Telegram або просто зателефонуй за номером +49 30 23125 042.",
        "Fülle das Formular unten aus und schick die fertige Nachricht per Telegram oder ruf einfach an: +49 30 23125 042.",
        "Fill in the form below and send the finished message on Telegram, or simply call +49 30 23125 042.",
    ),
    # Header and hero
    "Язык страницы": ("Мова сторінки", "Sprache der Seite", "Page language"),
    "Записаться": ("Записатися", "Anmelden", "Sign up"),
    "Фитнес · Бокс · Персональные тренировки": (
        "Фітнес · Бокс · Персональні тренування",
        "Fitness · Boxen · Personal Training",
        "Fitness · Boxing · Personal training",
    ),
    "Тренируйся на родном языке": ("Тренуйся рідною мовою", "Training in deiner Muttersprache", "Train in your native language"),
    "Персональный тренер с медалями и многолетним опытом. Объясняю и показываю по-русски и по-украински. Хельмштедт, Брауншвейг, Вольфсбург.": (
        "Персональний тренер із медалями та багаторічним досвідом. Пояснюю й показую українською та російською. Гельмштедт, Брауншвейг, Вольфсбург.",
        "Personal Trainer mit Medaillen und langjähriger Erfahrung. Ich erkläre und zeige alles auf Russisch und Ukrainisch. Helmstedt, Braunschweig, Wolfsburg.",
        "Personal trainer with medals and many years of experience. I explain and demonstrate in Russian and Ukrainian. Helmstedt, Braunschweig, Wolfsburg.",
    ),
    "Записаться на тренировку": ("Записатися на тренування", "Zum Training anmelden", "Book a session"),
    "Фото тренера": ("Фото тренера", "Foto des Trainers", "Trainer photo"),
    "Персональный тренер Макс в спортзале в Хельмштедте": (
        "Персональний тренер Макс у спортзалі в Гельмштедті",
        "Personal Trainer Max im Fitnessstudio in Helmstedt",
        "Personal trainer Max in a gym in Helmstedt",
    ),
    # Offer
    "Что я предлагаю": ("Що я пропоную", "Was ich anbiete", "What I offer"),
    "Программа под тебя: похудеть, набрать форму, стать сильнее. Слежу за техникой на каждом повторе.": (
        "Програма під тебе: схуднути, набрати форму, стати сильнішим. Стежу за технікою на кожному повторі.",
        "Ein Programm für dich: abnehmen, in Form kommen, stärker werden. Ich achte bei jeder Wiederholung auf die Technik.",
        "A programme made for you: lose weight, get in shape, get stronger. I watch your technique on every rep.",
    ),
    "Небольшие группы в зале или летом в парке. Дешевле, веселее, и есть с кем соревноваться.": (
        "Невеликі групи в залі або влітку в парку. Дешевше, веселіше, і є з ким змагатися.",
        "Kleine Gruppen im Studio oder im Sommer im Park. Günstiger, lustiger, und du hast jemanden, mit dem du dich messen kannst.",
        "Small groups in the gym or in the park in summer. Cheaper, more fun, and there is always someone to compete with.",
    ),
    "Стойка, удары, работа на лапах и мешке. Для начинающих и для тех, кто хочет вернуться в ринг.": (
        "Стійка, удари, робота на лапах і мішку. Для початківців і для тих, хто хоче повернутися в ринг.",
        "Grundstellung, Schläge, Arbeit an Pratzen und Sandsack. Für Einsteiger und alle, die zurück in den Ring wollen.",
        "Stance, punches, pad and bag work. For beginners and for anyone who wants to get back in the ring.",
    ),
    # Gym gallery
    "В зале": ("У залі", "Im Studio", "In the gym"),
    "Просторный зал с тренажёрами, свободными весами и кардиозоной. Здесь проходят персональные и групповые тренировки.": (
        "Просторий зал із тренажерами, вільними вагами й кардіозоною. Тут проходять персональні та групові тренування.",
        "Ein großzügiges Studio mit Geräten, freien Gewichten und Cardiobereich. Hier finden Personal- und Gruppentraining statt.",
        "A spacious gym with machines, free weights and a cardio area. This is where personal and group sessions take place.",
    ),
    "Светлый зал с силовыми тренажёрами": (
        "Світлий зал із силовими тренажерами",
        "Heller Trainingsraum mit Kraftgeräten",
        "Bright gym floor with weight machines",
    ),
    "Силовые тренажёры": ("Силові тренажери", "Kraftgeräte", "Weight machines"),
    "Две спортсменки тренируют пресс в паре на коврике": (
        "Дві спортсменки тренують прес у парі на килимку",
        "Zwei Sportlerinnen trainieren gemeinsam die Bauchmuskeln auf der Matte",
        "Two athletes doing a partner core exercise on a mat",
    ),
    "Тренировки в паре": ("Тренування в парі", "Partnertraining", "Partner training"),
    "Гантели и диски для штанги": ("Гантелі та диски для штанги", "Kurzhanteln und Hantelscheiben", "Dumbbells and weight plates"),
    "Свободные веса": ("Вільні ваги", "Freie Gewichte", "Free weights"),
    "Беговые дорожки и эллиптические тренажёры у окна": (
        "Бігові доріжки й орбітреки біля вікна",
        "Laufbänder und Crosstrainer am Fenster",
        "Treadmills and cross trainers by the window",
    ),
    "Кардиозона": ("Кардіозона", "Cardiobereich", "Cardio area"),
    "Фото с Wikimedia Commons, обрезаны:": (
        "Фото з Wikimedia Commons, обрізані:",
        "Fotos von Wikimedia Commons, zugeschnitten:",
        "Photos from Wikimedia Commons, cropped:",
    ),
    # About me
    "Обо мне": ("Про мене", "Über mich", "About me"),
    "Всю жизнь в спорте: бокс, фитнес, тренерская работа. Родом из Харькова, тренирую больше десяти лет: новичков, подростков и любителей бокса.": (
        "Усе життя в спорті: бокс, фітнес, тренерська робота. Родом із Харкова, тренерую понад десять років: початківців, підлітків і любителів боксу.",
        "Mein ganzes Leben im Sport: Boxen, Fitness, Trainerarbeit. Ich komme aus Charkiw und trainiere seit über zehn Jahren Einsteiger, Jugendliche und Boxfans.",
        "A whole life in sport: boxing, fitness, coaching. Originally from Kharkiv, I have been coaching for more than ten years: beginners, teenagers and boxing fans.",
    ),
    "лет в спорте": ("років у спорті", "Jahre im Sport", "years in sport"),
    "медалей": ("медалей", "Medaillen", "medals"),
    "язык тренировок": ("мова тренувань", "Trainingssprache", "training language"),
    "Достижения": ("Досягнення", "Erfolge", "Achievements"),
    "Золото, 1 место": ("Золото, 1 місце", "Gold, 1. Platz", "Gold, 1st place"),
    "Открытый турнир по боксу, Брауншвейг, 2019": (
        "Відкритий турнір із боксу, Брауншвейг, 2019",
        "Offenes Boxturnier, Braunschweig, 2019",
        "Open boxing tournament, Braunschweig, 2019",
    ),
    "Кубок клуба по боксу": ("Кубок клубу з боксу", "Vereinspokal im Boxen", "Club boxing cup"),
    "Вольфсбург, 2021": ("Вольфсбург, 2021", "Wolfsburg, 2021", "Wolfsburg, 2021"),
    "Курс тренеров, 2018": ("Курс тренерів, 2018", "Trainerlehrgang, 2018", "Coaching course, 2018"),
    "Три медали: золото, серебро и бронза": (
        "Три медалі: золото, срібло й бронза",
        "Drei Medaillen: Gold, Silber und Bronze",
        "Three medals: gold, silver and bronze",
    ),
    "Частые вопросы": ("Часті запитання", "Häufige Fragen", "Frequently asked questions"),
    # Sign-up form
    "Запись на тренировку": ("Запис на тренування", "Anmeldung zum Training", "Sign up for training"),
    "Заполни пару полей. Сообщение для Telegram соберётся само, останется только отправить.": (
        "Заповни кілька полів. Повідомлення для Telegram складеться саме, залишиться тільки надіслати.",
        "Fülle ein paar Felder aus. Die Nachricht für Telegram entsteht von selbst, du musst sie nur noch abschicken.",
        "Fill in a few fields. The Telegram message writes itself; all that is left is to send it.",
    ),
    "Имя": ("Ім’я", "Name", "Name"),
    "Например, Андрей": ("Наприклад, Андрій", "Zum Beispiel Andreas", "For example, Andrew"),
    "Что интересует": ("Що цікавить", "Was dich interessiert", "What interests you"),
    "Персональная тренировка": ("Персональне тренування", "Personal Training", "Personal training"),
    "Город": ("Місто", "Stadt", "City"),
    "Хельмштедт": ("Гельмштедт", "Helmstedt", "Helmstedt"),
    "Брауншвейг": ("Брауншвейг", "Braunschweig", "Braunschweig"),
    "Вольфсбург": ("Вольфсбург", "Wolfsburg", "Wolfsburg"),
    "Другой": ("Інше", "Andere", "Other"),
    "Уровень": ("Рівень", "Niveau", "Level"),
    "Новичок": ("Початківець", "Einsteiger", "Beginner"),
    "Уже тренируюсь": ("Уже тренуюся", "Trainiere schon", "Already training"),
    "Опытный": ("Досвідчений", "Erfahren", "Experienced"),
    "Цель или пожелания": ("Мета або побажання", "Ziel oder Wünsche", "Goal or wishes"),
    "Похудеть к лету, удобно по вечерам…": (
        "Схуднути до літа, зручно ввечері…",
        "Bis zum Sommer abnehmen, am liebsten abends…",
        "Lose weight by summer, evenings suit me best…",
    ),
    "Собрать сообщение": ("Скласти повідомлення", "Nachricht erstellen", "Create message"),
    "Форма загружается…": ("Форма завантажується…", "Das Formular wird geladen…", "Loading the form…"),
    "Здесь появится текст сообщения.": (
        "Тут з’явиться текст повідомлення.",
        "Hier erscheint der Text der Nachricht.",
        "The message text will appear here.",
    ),
    "Скопировать": ("Скопіювати", "Kopieren", "Copy"),
    "Открыть Telegram": ("Відкрити Telegram", "Telegram öffnen", "Open Telegram"),
    "© Макс Мустерман": ("© Макс Мустерман", "© Max Mustermann", "© Max Mustermann"),
    "Портфолио": ("Портфоліо", "Portfolio", "Portfolio"),
    "Все проекты": ("Усі проєкти", "Alle Projekte", "All projects"),
    # The message and status texts built by the page's Python
    "Здравствуйте, Макс!": ("Добрий день, Максе!", "Hallo Max!", "Hello Max,"),
    "Меня зовут": ("Мене звати", "Ich heiße", "My name is"),
    "Интересует:": ("Цікавить:", "Interesse:", "Interested in:"),
    "Город:": ("Місто:", "Stadt:", "City:"),
    "Уровень:": ("Рівень:", "Niveau:", "Level:"),
    "Цель:": ("Мета:", "Ziel:", "Goal:"),
    "Когда можно начать?": ("Коли можна почати?", "Wann kann ich anfangen?", "When can I start?"),
    "Готово: скопируй и отправь в Telegram.": (
        "Готово: скопіюй і надішли в Telegram.",
        "Fertig: kopieren und per Telegram senden.",
        "Done: copy it and send it on Telegram.",
    ),
    "Скопировано.": ("Скопійовано.", "Kopiert.", "Copied."),
    "Выдели текст и скопируй вручную.": (
        "Виділи текст і скопіюй вручну.",
        "Markiere den Text und kopiere ihn von Hand.",
        "Select the text and copy it by hand.",
    ),
    "Всё готово. Заполни форму.": ("Усе готово. Заповни форму.", "Alles bereit. Füll das Formular aus.", "All set. Fill in the form."),
}
COLUMN = {"uk": 0, "de": 1, "en": 2}


def collapse(text):
    return " ".join(text.split())


def without_russian_notes(page):
    """Drop the Russian notes for whoever edits the source; they are not page text."""
    has_cyrillic = re.compile(f"[{CYRILLIC}]")
    page = re.sub(r"(\n[ \t]*)?<!--.*?-->", lambda m: "" if has_cyrillic.search(m.group()) else m.group(), page, flags=re.S)
    page = re.sub(r"(\n[ \t]*)?/\*.*?\*/", lambda m: "" if has_cyrillic.search(m.group()) else m.group(), page, flags=re.S)
    # Python comments after code, such as the note on the Telegram name.
    return re.sub(rf"[ \t]+# [^\n]*[{CYRILLIC}][^\n]*", "", page)


def replace_once(page, old, new):
    if page.count(old) != 1:
        raise ValueError(f"expected exactly one {old!r} in index.html")
    return page.replace(old, new)


def render(language, source=None):
    """Return the page in one language; raise ValueError for untranslated text."""
    filename, locale, fonts = LANGUAGES[language]
    page = without_russian_notes(source if source is not None else (DEMO / "index.html").read_text(encoding="utf-8"))
    missing = []

    def translate(match):
        raw = match.group()
        key = collapse(raw)
        if key not in TRANSLATIONS:
            missing.append(key)
            return raw
        lead = raw[: len(raw) - len(raw.lstrip())]
        trail = raw[len(raw.rstrip()):]
        # Wrapped paragraphs become one line; keep only the outer spacing.
        return lead + TRANSLATIONS[key][COLUMN[language]] + trail

    used = set()
    page = PASSAGE.sub(lambda match: used.add(collapse(match.group())) or translate(match), page)
    if missing:
        raise ValueError("untranslated Russian text: " + "; ".join(dict.fromkeys(missing)))
    # Text removed from the Russian page leaves its translation behind; drop it here too.
    unused = [key for key in TRANSLATIONS if key not in used]
    if unused:
        raise ValueError("translations no longer on the Russian page: " + "; ".join(unused))
    url = SITE + filename
    page = replace_once(page, '<html lang="ru">', f'<html lang="{language}">')
    page = replace_once(page, f'<link rel="canonical" href="{SITE}" />', f'<link rel="canonical" href="{url}" />')
    page = replace_once(page, f'<meta property="og:url" content="{SITE}" />', f'<meta property="og:url" content="{url}" />')
    page = replace_once(page, '<meta property="og:locale" content="ru_RU" />', f'<meta property="og:locale" content="{locale}" />')
    page = replace_once(page, ' lang="ru" aria-current="page">', ' lang="ru">')
    page = replace_once(page, f'<a href="{filename}" hreflang="{language}" lang="{language}">',
                        f'<a href="{filename}" hreflang="{language}" lang="{language}" aria-current="page">')
    if fonts != "cyrillic":
        for family in ("inter", "oswald"):
            page = replace_once(page, f'rel="preload"\n      href="fonts/{family}-cyrillic.woff2"',
                                f'rel="preload"\n      href="fonts/{family}-{fonts}.woff2"')
    head, rest = page.split("\n", 1)
    return head + "\n" + HEADER + rest


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Only report pages that are out of date.")
    args = parser.parse_args(argv)
    stale = []
    for language, (filename, _, _) in LANGUAGES.items():
        target = DEMO / filename
        page = render(language)
        if args.check:
            if not target.is_file() or target.read_text(encoding="utf-8") != page:
                stale.append(filename)
        else:
            target.write_text(page, encoding="utf-8")
    if stale:
        print("Out of date, run scripts/build_trainer_max_languages.py: " + ", ".join(stale), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
