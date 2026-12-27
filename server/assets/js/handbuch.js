/* Generated from frontend/static-scripts/site/handbuch.ts; edit the source. */
/* Skripte des Handbuchs (/handbuch/, server/assets/files/handbuch.html). Sie standen früher
   eingebettet in der Seite; die CSP lässt eingebettete Skripte nur mit Nonce zu, die statische
   Seite hat keine. Die Seite lädt diese Datei an derselben Stelle, die Reihenfolge bleibt. */
// Sprache: Auf Russisch übersetzt dieses Skript die deutschen Texte des Handbuchs.
(function () {
    const supportedLanguages = new Set(["de", "ru"]);
    const queryLang = new URLSearchParams(location.search).get("lang");
    const cookieLang = document.cookie
        .split(";")
        .map((entry) => entry.trim())
        .find((entry) => entry.startsWith("preferred_lang="))
        ?.split("=")[1] || "";
    let storedLang = "";
    try {
        storedLang = localStorage.getItem("preferred_lang") || "";
    }
    catch (error) {
        storedLang = "";
    }
    const browserLang = (navigator.languages || [navigator.language || ""])
        .map((lang) => String(lang).slice(0, 2).toLowerCase())
        .find((lang) => supportedLanguages.has(lang)) || "";
    const requestedLang = [queryLang, storedLang, cookieLang, browserLang]
        .map((lang) => String(lang || "").slice(0, 2).toLowerCase())
        .find((lang) => supportedLanguages.has(lang)) || "de";
    function persistLanguage(lang) {
        if (!supportedLanguages.has(lang))
            return;
        try {
            localStorage.setItem("preferred_lang", lang);
        }
        catch (error) {
            /* localStorage unavailable */
        }
        document.cookie =
            "preferred_lang=" +
                encodeURIComponent(lang) +
                ";path=/;max-age=31536000;samesite=lax";
    }
    if (supportedLanguages.has(String(queryLang || "").slice(0, 2).toLowerCase())) {
        persistLanguage(requestedLang);
    }
    if (requestedLang !== "ru")
        return;
    const text = new Map([
        ["Zum Inhalt springen", "Перейти к содержанию"],
        ["Zur Startseite", "На главную"],
        ["Aktuell", "Актуально"],
        ["Konto", "Аккаунт"],
        ["Kontakt", "Контакт"],
        ["Leistungen", "Услуги"],
        ["Seiten", "Страницы"],
        ["FAQ", "FAQ"],
        ["Handbuch · Stand April 2026", "Руководство · актуально на апрель 2026"],
        ["Die aktuelle Kurzfassung der Seite.", "Краткое руководство по текущей версии сайта."],
        [
            "Dieses Handbuch erklärt nur die Bedienung der Website: wo du Leistungen findest, wann ein Konto nötig ist, wie der Kontakt vorbereitet wird und welche Zusatzseiten es gibt.",
            "Это руководство объясняет только работу сайта: где найти услуги, когда нужен аккаунт, как подготовить обращение и какие дополнительные страницы есть.",
        ],
        ["6 Bereiche", "6 разделов"],
        ["Weniger Inhalte, schneller orientiert", "Меньше лишнего, быстрее найти нужное"],
        ["Direkt erklärt", "Объяснено прямо"],
        ["Keine alten Verzeichnisse und keine Umwege", "Без старых каталогов и лишних переходов"],
        ["Leistungen, Kontakt, Konto und geschütztes Wetter", "Услуги, контакт, аккаунт и защищённая погода"],
        ["Kurzübersicht", "Краткий обзор"],
        [
            "Rechtliche Hinweise stehen auf der Seite „Projektbedingungen“. Hier geht es nur um die praktische Nutzung der Website.",
            "Правовые указания размещены на странице «Условия проектов». Здесь речь только о практическом использовании сайта.",
        ],
        ["Öffentlich", "Открыто"],
        ["Leistungen, Kontaktbereich und Handbuch", "Услуги, раздел контактов и руководство"],
        ["Mit Konto", "С аккаунтом"],
        ["Wetter, Profil verwalten, Konto löschen, persönliche Funktionen nutzen", "Погода, управление профилем, удаление аккаунта и личные функции"],
        ["Anliegen kurz vorbereiten und passenden Kanal wählen", "Кратко подготовить вопрос и выбрать подходящий канал"],
        ["Stand", "Статус"],
        ["Auf die aktuelle Navigation reduziert", "Сокращено до актуальной навигации"],
        ["Aktueller Stand", "Текущее состояние"],
        ["Was heute wichtig ist und wo du es findest.", "Что сейчас важно и где это найти."],
        ["Wichtig", "Важно"],
        ["Was du auf der Startseite findest", "Что есть на главной странице"],
        [
            "Die Startseite ist der zentrale Einstieg. Von dort erreichst du Leistungen, Kontakt, Login, Handbuch und die rechtlichen Informationen.",
            "Главная страница — главный вход. Оттуда доступны услуги, контакт, вход, руководство и правовая информация.",
        ],
        ["Leistungen direkt auf der Startseite", "Услуги прямо на главной странице"],
        ["Unter dem Foto auf der Startseite findest du weitere nützliche, interaktive Fenster.", "Под фотографией на главной странице находятся другие полезные интерактивные окна."],
        ["Kontaktbereich über „Kontakt“ oder die Startseite", "Раздел контактов через «Контакт» или главную страницу"],
        ["Login nur für persönliche Funktionen und direkte Kontaktdaten", "Вход нужен только для личных функций и прямых контактов"],
        ["Projektbedingungen als Zusatzseite; Wetter ohne Login", "Условия проектов как дополнительная страница; погода без входа"],
        ["Konto", "Аккаунт"],
        ["Ein Konto brauchst du nur für geschützte Bereiche, eigene Daten und direkte Kontaktinformationen.", "Аккаунт нужен только для защищённых разделов, личных данных и прямых контактов."],
        ["Registrierung mit E-Mail-Adresse und Passwort", "Регистрация с e-mail и паролем"],
        ["Passwort-Reset über „Passwort vergessen?“", "Сброс пароля через «Забыли пароль?»"],
        ["Spam-Ordner prüfen, falls keine E-Mail ankommt", "Проверьте папку спам, если письмо не пришло"],
        ["Konto im Bereich „Mein Konto“ selbst löschen", "Удалить аккаунт можно самостоятельно в разделе «Мой аккаунт»"],
        ["Nach 10 Minuten ohne Aktivität ist ein neuer Login nötig", "После 10 минут без активности нужно войти заново"],
        ["Konto & Login", "Аккаунт и вход"],
        ["Anmeldung nur dort, wo persönliche Funktionen nötig sind.", "Вход нужен только там, где используются личные функции."],
        ["Für Leistungen, Kontaktbereich und Handbuch ist kein Login nötig.", "Для услуг, раздела контактов и руководства вход не нужен."],
        ["Für die Wetterseite ist kein Login nötig. Gespeicherte Wetter-Suchen sind nach Anmeldung verfügbar.", "Для страницы погоды вход не нужен. Сохраненные погодные поиски доступны после входа."],
        ["Für direkte Kontaktdaten, Profil, Kontoverwaltung und persönliche Funktionen anmelden oder registrieren.", "Для прямых контактов, профиля, управления аккаунтом и личных функций нужно войти или зарегистрироваться."],
        ["Bei der Registrierung genügen E-Mail-Adresse und Passwort.", "Для регистрации достаточно e-mail и пароля."],
        ["Nach dem Login stehen „Mein Konto“ und weitere persönliche Funktionen bereit.", "После входа доступны «Мой аккаунт» и другие личные функции."],
        ["Passwort vergessen? Reset-Link auf der Login-Seite nutzen.", "Забыли пароль? Используйте ссылку сброса на странице входа."],
        ["Nach 10 Minuten Inaktivität meldet die App das Konto automatisch auf allen Geräten ab.", "После 10 минут бездействия приложение автоматически выходит из аккаунта на всех устройствах."],
        ["Ein Profilbild ist optional. Für den normalen Überblick über die Website ist es nicht erforderlich.", "Фото профиля необязательно. Для обычного просмотра сайта оно не требуется."],
        ["Automatische Abmeldung:", "Автоматический выход:"],
        ["Wenn du 10 Minuten lang nichts machst, endet die Sitzung. Danach einfach erneut anmelden.", "Если вы 10 минут ничего не делаете, сессия завершается. После этого просто войдите снова."],
        ["Wichtig:", "Важно:"],
        ["Öffentliche Seiten bleiben ohne Login erreichbar; direkte Kontaktdaten erscheinen erst nach Anmeldung.", "Открытые страницы доступны без входа; прямые контакты появляются только после входа."],
        ["Kontakt & Ablauf", "Контакт и порядок"],
        ["Anliegen kurz beschreiben und über das Formular absenden.", "Кратко опишите запрос и отправьте его через форму."],
        ["Über Startseite oder", "Через главную страницу или"],
        ["direkt zum Kontaktbereich", "сразу в раздел контактов"],
        ["Kontaktformular öffnen und Anliegen strukturiert beschreiben", "Откройте контактную форму и структурно опишите запрос"],
        ["Kurz schreiben, worum es geht, welche digitale Leistung gebraucht wird und ob Fristen laufen", "Кратко напишите, в чём задача, какая цифровая услуга нужна и есть ли сроки"],
        ["Bei Unterlagen am besten relevante Dateien oder Links vorbereiten", "Лучше заранее подготовить релевантные файлы или ссылки"],
        ["Antwort und weitere Abstimmung erfolgen nach Prüfung der Anfrage", "Ответ и дальнейшее согласование после проверки запроса"],
        ["Das Kontaktformular ist der Hauptweg für neue Anfragen. Rechtlich notwendige Kontaktdaten stehen weiterhin im Impressum.", "Контактная форма — основной путь для новых запросов. Обязательные юридические контакты остаются в Impressum."],
        ["Die Startseite zeigt den aktuellen Kern des Angebots kompakt an.", "Главная страница компактно показывает актуальную суть предложения."],
        ["Digitale Dienste", "Цифровые услуги"],
        ["Webseiten-Anpassung und Webseiten-Reparatur", "Изменение и исправление сайтов"],
        ["Web-, Software-, JSON- und UI-Lokalisierung Deutsch/Russisch/Ukrainisch", "Локализация веба, ПО, JSON и UI немецкий/русский/украинский"],
        ["Digitale Inhalte, Produkttexte und strukturierte Kommunikation", "Цифровой контент, тексты продуктов и структурная коммуникация"],
        ["Remote-Arbeit, deutschlandweit digital tätig", "Удалённая работа, цифровые услуги по Германии"],
        ["KI-gestützte Vorbereitung mit menschlicher Prüfung", "Подготовка с помощью ИИ и человеческая проверка"],
        ["Es gibt bewusst kein separates öffentliches Verzeichnis mehr. Die Leistungsübersicht auf der Startseite ist der aktuelle Hauptweg.", "Отдельного публичного каталога больше нет намеренно. Обзор услуг на главной странице — основной актуальный путь."],
        [
            "Für Personen, die mich beim Aufbau der Webseite mit Ideen und Unterstützung begleitet haben, sind individuelle Rabatte von bis zu 50 % möglich. Sonstige Aufträge werden zu den aktuell gültigen Preisen berechnet. Individuelle Absprachen sind nach Rücksprache möglich.",
            "Для людей, которые помогали мне идеями и поддержкой при создании сайта, по договоренности возможна индивидуальная скидка до 50 %. Остальные заказы рассчитываются по актуальным ценам. Индивидуальные договоренности возможны после согласования.",
        ],
        ["Web", "Веб"],
        ["Anpassung, Reparatur und strukturierte Inhaltspflege.", "Изменения, исправления и структурное ведение контента."],
        ["Lokalisierung", "Локализация"],
        ["Deutsch/Russisch/Ukrainisch für Webseiten, JSON-Dateien und UI-Texte.", "Немецкий/русский для сайтов, JSON-файлов и UI-текстов."],
        ["Inhalte", "Контент"],
        ["Produkttexte, digitale Kommunikation und Textoptimierung.", "Тексты продуктов, цифровая коммуникация и оптимизация текста."],
        ["Format", "Формат"],
        ["Remote-Arbeit als Standard, deutschlandweit digital.", "Удалённая работа как стандарт, цифрово по всей Германии."],
        ["Kontaktbereich öffnen", "Открыть контакты"],
        ["Nützliche Seiten", "Полезные страницы"],
        ["Wenige Zusatzseiten mit klarem Zweck.", "Несколько дополнительных страниц с понятной задачей."],
        ["Wetter ohne Login", "Погода без входа"],
        ["Aktuelles Wetter und Ortssuche sind öffentlich nutzbar. Letzte Orte bleiben lokal in diesem Browser gespeichert, auch ohne Anmeldung.", "Актуальная погода и поиск по городам доступны публично. Последние места сохраняются локально в этом браузере, в том числе без входа."],
        ["Rechtliches", "Правовая информация"],
        ["Projektbedingungen, Datenschutz und Hinweise zu externen Diensten.", "Условия проектов, конфиденциальность и указания по внешним сервисам."],
        ["Kurze Hilfe (FAQ)", "Краткая помощь (FAQ)"],
        ["Häufige Fragen schnell beantwortet.", "Быстрые ответы на частые вопросы."],
        ["Brauche ich ein Konto?", "Нужен ли мне аккаунт?"],
        ["Nein für Übersicht, Handbuch, Wetter und den Kontaktbereich. Ja für Profil und persönliche Funktionen.", "Нет для обзора, руководства, погоды и раздела контактов. Да для профиля и личных функций."],
        ["Wie komme ich schnell zum Kontakt?", "Как быстро перейти к контакту?"],
        ["Über die Startseite oder direkt über /kontakt/.", "Через главную страницу или напрямую через /kontakt/."],
        ["Wo finde ich E-Mail und Telefonnummer?", "Где найти e-mail и номер телефона?"],
        ["Direkte Kontaktdaten sind auf der Kontaktseite öffentlich sichtbar.", "Прямые контакты доступны на странице контактов без входа."],
        ["Passwort vergessen?", "Забыли пароль?"],
        ["Auf der Login-Seite „Passwort vergessen?“ nutzen und auch den Spam-Ordner prüfen.", "На странице входа нажмите «Забыли пароль?» и проверьте папку спам."],
        ["Warum wurde ich automatisch abgemeldet?", "Почему меня автоматически вывело?"],
        ["Aus Sicherheitsgründen beendet die App nach 10 Minuten ohne Aktivität die Anmeldung auf allen Geräten.", "По соображениям безопасности приложение завершает вход на всех устройствах после 10 минут без активности."],
        ["Sprache wechseln?", "Сменить язык?"],
        ["Die Sprache folgt der Auswahl auf den anderen Seiten.", "Язык следует выбору на других страницах."],
        ["© 2025–2026 Übersetzungsservice", "© 2025–2026 Переводческий сервис"],
        ["Startseite", "Главная"],
        ["Handbuch", "Руководство"],
        ["Impressum", "Импрессум"],
        ["Projektbedingungen", "Условия проектов"],
    ]);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            const parent = node.parentElement;
            if (!parent || ["SCRIPT", "STYLE"].includes(parent.tagName)) {
                return NodeFilter.FILTER_REJECT;
            }
            return node.nodeValue.trim()
                ? NodeFilter.FILTER_ACCEPT
                : NodeFilter.FILTER_REJECT;
        },
    });
    const nodes = [];
    while (walker.nextNode()) {
        nodes.push(walker.currentNode);
    }
    nodes.forEach((node) => {
        const source = node.nodeValue;
        const key = source.replace(/\s+/g, " ").trim();
        const value = text.get(key);
        if (!value)
            return;
        const leading = source.match(/^\s*/)?.[0] || "";
        const trailing = source.match(/\s*$/)?.[0] || "";
        node.nodeValue = leading + value + trailing;
    });
    const attributes = [
        [".brand", "aria-label", "На главную"],
        [".manual-toc", "aria-label", "Навигация"],
        [".hero-list", "aria-label", "Преимущества кратко"],
        [".panel", "aria-label", "Краткий обзор"],
        [".site-footer", "aria-label", "Футер руководства"],
        ["[data-scroll-top]", "aria-label", "Наверх страницы"],
        ["[data-scroll-top]", "title", "Наверх страницы"],
    ];
    attributes.forEach(([selector, attr, value]) => {
        const element = document.querySelector(selector);
        if (element) {
            element.setAttribute(attr, value);
        }
    });
    document.documentElement.lang = "ru";
    document.title = "Руководство — демонстрация портфолио | Beirit Web";
    const description = "Пример руководства пользователя для демонстрации портфолио с аккаунтом, контактными формами и другими функциями приложения.";
    document.querySelector('meta[name="description"]').content = description;
    document.querySelector('meta[property="og:title"]').content = document.title;
    document.querySelector('meta[property="og:description"]').content = description;
    document.querySelector('meta[name="twitter:title"]').content = document.title;
    document.querySelector('meta[name="twitter:description"]').content = description;
})();
// Einblenden der Abschnitte beim Scrollen.
(function () {
    const revealTargets = [
        [".hero-card", "left", 40, 800, "1.25rem"],
        [".panel", "right", 120, 800, "1.25rem"],
        [".hero-copy > *", "up", 120, 780, "1rem"],
        [".manual-visual-window", "zoom", 220, 760, ""],
        [".mini-card", "up", 220, 720, "0.9rem"],
        [".section-card", "up", 40, 760, "1rem"],
        [".section-header", "up", 100, 720, "0.9rem"],
        [".info-box", "up", 150, 720, "0.9rem"],
        [".stats .stat", "up", 170, 720, "0.85rem"],
        [".checklist > li, .list > li", "up", 190, 700, "0.8rem"],
        [".faq-item", "up", 170, 720, "0.9rem"],
    ];
    const prepared = new Set();
    revealTargets.forEach(([selector, reveal, baseDelay, duration, distance]) => {
        document.querySelectorAll(selector).forEach((element, index) => {
            if (prepared.has(element))
                return;
            prepared.add(element);
            element.dataset.manualReveal = reveal;
            element.style.setProperty("--manual-reveal-delay", `${Math.min(baseDelay + index * 70, 760)}ms`);
            element.style.setProperty("--manual-reveal-duration", `${duration}ms`);
            if (distance) {
                element.style.setProperty("--manual-reveal-distance", distance);
            }
        });
    });
    const elements = Array.from(prepared);
    if (!elements.length)
        return;
    const revealNow = (element) => element.classList.add("is-revealed");
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || !("IntersectionObserver" in window)) {
        elements.forEach(revealNow);
        return;
    }
    document.documentElement.classList.add("manual-motion-ready");
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting)
                return;
            revealNow(entry.target);
            observer.unobserve(entry.target);
        });
    }, {
        threshold: 0.14,
        rootMargin: "0px 0px -10% 0px",
    });
    elements.forEach((element) => observer.observe(element));
})();
// Knopf „nach oben“ in der Fußzeile.
(function () {
    const scrollTopLink = document.querySelector("[data-scroll-top]");
    const scrollTopTrigger = document.querySelector("[data-scroll-top-trigger]");
    if (!scrollTopLink || !scrollTopTrigger)
        return;
    function updateScrollTopLink() {
        const isVisible = scrollTopTrigger.getBoundingClientRect().bottom <= 24;
        scrollTopLink.classList.toggle("is-visible", isVisible);
    }
    scrollTopLink.addEventListener("click", function (event) {
        event.preventDefault();
        scrollTo({ top: 0, behavior: "smooth" });
    });
    updateScrollTopLink();
    addEventListener("scroll", updateScrollTopLink, { passive: true });
    addEventListener("resize", updateScrollTopLink);
})();
