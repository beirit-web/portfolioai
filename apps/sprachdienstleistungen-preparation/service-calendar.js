/* Generated from frontend/static-scripts/sprachdienstleistungen/service-calendar.ts; edit the source. */
/* Availability calendar of the language services site with non-binding appointment requests. Individual appointments stay on the server. */
(() => {
    if (customElements.get("service-calendar"))
        return;
    const stylesheet = new URL("service-calendar.css", document.currentScript.src).href;
    /** "a, b und c" */
    const listed = (parts, and) => [parts.slice(0, -1).join(", "), parts[parts.length - 1]].filter(Boolean).join(` ${and} `);
    const copy = {
        de: {
            title: "Terminkalender", badge: "Unverbindlich",
            note: "Wählen Sie einen freien Tag und senden Sie eine Anfrage. Der Termin gilt erst nach meiner Bestätigung per E-Mail.",
            previous: "Vorheriger Monat", next: "Nächster Monat", today: "Heute", back: "Zurück", forward: "Weiter",
            free: "Verfügbar", closed: "Nicht verfügbar", selected: "Ausgewählter Tag",
            freeTimes: (times) => `Frei ${listed(times, "und")} Uhr`, openEnd: (time) => `ab ${time}`,
            loading: "Verfügbarkeit wird geladen …", error: "Verfügbarkeit derzeit nicht abrufbar.", retry: "Erneut versuchen", unknown: "Verfügbarkeit ausstehend",
            weekdays: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
            requestDay: "Diesen Tag anfragen",
            hintTitle: "Kurz vorab",
            hints: ["Telefonisch und online: deutschlandweit", "Persönlich: Helmstedt und Umgebung", "Unverbindlich: Bestätigung per E-Mail"],
            telegramLead: "Lieber kurz schreiben?", telegram: "Auf Telegram schreiben", newWindow: "öffnet Telegram in einem neuen Fenster",
            formTitle: (date) => `Terminanfrage für ${date}`,
            chooseFreeDay: "Bitte wählen Sie im Kalender einen verfügbaren Tag.",
            time: "Wunschzeit ab", timeOption: (time) => `${time} Uhr`,
            format: "Gesprächsform", formats: { person: "Persönlich", phone: "Telefonisch", online: "Online" },
            name: "Name", email: "E-Mail-Adresse", phone: "Telefonnummer (optional)",
            message: "Worum geht es?", messageHint: "Zum Beispiel: Termin beim Bürgeramt, Arztgespräch oder Telefonat mit der Krankenkasse.",
            privacy: "Ich stimme zu, dass meine Angaben zur Bearbeitung der Anfrage gespeichert werden.", privacyLink: "Datenschutzhinweise",
            submit: "Anfrage senden", sending: "Wird gesendet …", cancel: "Abbrechen",
            binding: "Die Anfrage ist unverbindlich und kostenlos. Ich melde mich per E-Mail, um den Termin zu bestätigen oder einen anderen vorzuschlagen.",
            sentTitle: "Danke, Ihre Anfrage ist eingegangen.",
            sentText: (date, time) => `Wunschtermin: ${date}, ab ${time} Uhr.`,
            sentFormat: "Gesprächsform", sentEmail: "Antwort an",
            sentConfirmed: "Eine Eingangsbestätigung ist per E-Mail unterwegs. Schauen Sie bei Bedarf auch im Spam-Ordner nach.",
            nextTitle: "So geht es weiter",
            nextSteps: [
                "Ich prüfe Ihre Anfrage und den gewünschten Termin.",
                "Sie erhalten eine E-Mail mit meiner Bestätigung oder einem anderen Terminvorschlag. Bitte prüfen Sie auch den Spam-Ordner.",
                "Erst mit meiner Bestätigung ist der Termin vereinbart. Bis dahin ist nichts verbindlich.",
            ],
            again: "Weitere Anfrage",
            errors: {
                name: "Bitte geben Sie Ihren Namen ein.", email: "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
                phone: "Bitte prüfen Sie die Telefonnummer.", format: "Bitte wählen Sie eine Gesprächsform.",
                message: "Bitte beschreiben Sie Ihr Anliegen in mindestens 10 Zeichen.", privacy: "Bitte bestätigen Sie die Datenschutzhinweise.",
                date: "Dieser Tag ist nicht mehr verfügbar. Bitte wählen Sie einen anderen.", time: "Diese Uhrzeit ist nicht mehr verfügbar. Bitte wählen Sie eine andere.",
                summary: "Bitte prüfen Sie die markierten Angaben.", rate: "Zu viele Anfragen in kurzer Zeit. Bitte versuchen Sie es später erneut.",
                network: "Die Anfrage konnte gerade nicht gesendet werden. Bitte versuchen Sie es später erneut.",
            },
        },
        ru: {
            title: "Календарь встреч", badge: "Без обязательств",
            note: "Выберите свободный день и отправьте заявку. Встреча считается назначенной только после моего подтверждения по электронной почте.",
            previous: "Предыдущий месяц", next: "Следующий месяц", today: "Сегодня", back: "Назад", forward: "Далее",
            free: "Доступно", closed: "Недоступно", selected: "Выбранный день",
            freeTimes: (times) => `Свободно ${listed(times, "и")}`, openEnd: (time) => `с ${time}`,
            loading: "Загрузка свободного времени …", error: "Свободное время сейчас недоступно.", retry: "Повторить", unknown: "Ожидание свободного времени",
            weekdays: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
            requestDay: "Запросить этот день",
            hintTitle: "Коротко",
            hints: ["По телефону и онлайн: по всей Германии", "Лично: Хельмштедт и окрестности", "Без обязательств: подтверждение по электронной почте"],
            telegramLead: "Удобнее написать?", telegram: "Написать в Telegram", newWindow: "откроет Telegram в новом окне",
            formTitle: (date) => `Заявка на встречу: ${date}`,
            chooseFreeDay: "Пожалуйста, выберите в календаре свободный день.",
            time: "Желаемое время с", timeOption: (time) => time,
            format: "Формат встречи", formats: { person: "Лично", phone: "По телефону", online: "Онлайн" },
            name: "Имя", email: "Адрес электронной почты", phone: "Номер телефона (необязательно)",
            message: "О чём идёт речь?", messageHint: "Например: приём в ведомстве, разговор с врачом или звонок в больничную кассу.",
            privacy: "Я согласен(на), что мои данные будут сохранены для обработки заявки.", privacyLink: "Защита данных",
            submit: "Отправить заявку", sending: "Отправка …", cancel: "Отмена",
            binding: "Заявка ни к чему не обязывает и бесплатна. Я отвечу по электронной почте, чтобы подтвердить встречу или предложить другое время.",
            sentTitle: "Спасибо, ваша заявка получена.",
            sentText: (date, time) => `Желаемая встреча: ${date}, с ${time}.`,
            sentFormat: "Формат встречи", sentEmail: "Ответ на адрес",
            sentConfirmed: "Подтверждение получения отправлено вам по электронной почте. При необходимости проверьте папку «Спам».",
            nextTitle: "Что будет дальше",
            nextSteps: [
                "Я проверю Вашу заявку и желаемую дату.",
                "Вы получите письмо с моим подтверждением или предложением другого времени. Пожалуйста, проверьте также папку «Спам».",
                "Встреча считается назначенной только после моего подтверждения. До этого ничего не является обязательным.",
            ],
            again: "Новая заявка",
            errors: {
                name: "Пожалуйста, укажите ваше имя.", email: "Пожалуйста, укажите действительный адрес электронной почты.",
                phone: "Пожалуйста, проверьте номер телефона.", format: "Пожалуйста, выберите формат встречи.",
                message: "Пожалуйста, опишите ваш вопрос (не менее 10 символов).", privacy: "Пожалуйста, подтвердите согласие с правилами защиты данных.",
                date: "Этот день больше недоступен. Пожалуйста, выберите другой.", time: "Это время больше недоступно. Пожалуйста, выберите другое.",
                summary: "Пожалуйста, проверьте отмеченные поля.", rate: "Слишком много заявок за короткое время. Пожалуйста, попробуйте позже.",
                network: "Сейчас не удалось отправить заявку. Пожалуйста, попробуйте позже.",
            },
        },
    };
    /** Öffentliches Telegram-Konto der Marke Beirit Web. */
    const TELEGRAM_URL = "https://t.me/WebundPython";
    /** Baut Elemente aus Text statt aus HTML-Zeichenketten: Eingaben und Übersetzungen bleiben immer Text. */
    const h = (tag, attributes = {}, ...children) => {
        const element = document.createElement(tag);
        for (const [name, value] of Object.entries(attributes)) {
            if (value !== false && value != null)
                element.setAttribute(name, value === true ? "" : String(value));
        }
        element.append(...children.filter((child) => child != null && child !== false));
        return element;
    };
    const SVG = "http://www.w3.org/2000/svg";
    const svg = (tag, attributes) => {
        const element = document.createElementNS(SVG, tag);
        for (const [name, value] of Object.entries(attributes))
            element.setAttribute(name, value);
        return element;
    };
    const telegramIcon = () => {
        const icon = svg("svg", { viewBox: "0 0 24 24", width: "20", height: "20", "aria-hidden": "true", focusable: "false" });
        icon.append(svg("circle", { cx: "12", cy: "12", r: "12", fill: "#229ED9" }), svg("path", { fill: "#fff",
            d: "M5.4 11.7 17 7.2c.6-.2 1 .1.9.9l-2 9.3c-.1.6-.5.8-1 .5l-3-2.2-1.5 1.4c-.2.2-.3.3-.6.3l.2-3.1 5.6-5.1c.3-.2-.1-.4-.4-.2l-6.9 4.4-3-.9c-.6-.2-.6-.6.1-.9Z" }));
        return icon;
    };
    const FIELDS = ["time", "format", "name", "email", "phone", "message", "privacy"];
    const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const atNoon = (year, month, day) => new Date(year, month, day, 12);
    const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
    const clock = (total) => `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
    const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    const isWindow = (value) => Array.isArray(value) && value.length === 2
        && TIME.test(value[0]) && (value[1] === null || TIME.test(value[1]));
    /** The start of the free time, then every half hour as long as one hour fits, at the latest 16:00. */
    const timeChoices = ([first, end]) => {
        const choices = [first], last = end ? minutes(end) - 60 : 16 * 60;
        for (let total = Math.floor(minutes(first) / 30) * 30 + 30; total <= last; total += 30)
            choices.push(clock(total));
        return choices;
    };
    const emptyDraft = () => ({ time: "", format: "", name: "", email: "", phone: "", message: "", privacy: false, website: "" });
    class ServiceCalendar extends HTMLElement {
        static get observedAttributes() { return ["lang"]; }
        connectedCallback() {
            if (!this.shadowRoot) {
                this.today = new Date();
                this.selected = atNoon(this.today.getFullYear(), this.today.getMonth(), this.today.getDate());
                this.month = atNoon(this.selected.getFullYear(), this.selected.getMonth(), 1);
                this.formOpen = false;
                this.draft = emptyDraft();
                this.errors = {};
                this.formError = "";
                this.sending = false;
                this.sent = null;
                this.autoPick = 3;
                const root = this.attachShadow({ mode: "open" });
                const link = document.createElement("link");
                link.rel = "stylesheet";
                link.href = stylesheet;
                this.content = document.createElement("div");
                this.requestBox = document.createElement("div");
                this.requestBox.className = "request";
                root.append(link, this.content, this.requestBox);
                root.addEventListener("click", (event) => this.onClick(event));
                root.addEventListener("keydown", (event) => this.onKeydown(event));
                root.addEventListener("input", (event) => this.onInput(event));
                root.addEventListener("change", (event) => this.onInput(event));
                root.addEventListener("submit", (event) => this.onSubmit(event));
                document.addEventListener("click", (event) => this.onServiceLink(event));
            }
            this.observer = new MutationObserver(() => this.render());
            this.observer.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
            this.loadAvailability();
        }
        disconnectedCallback() { this.observer?.disconnect(); this.controller?.abort(); }
        attributeChangedCallback() { if (this.content)
            this.render(); }
        get language() {
            const language = (document.documentElement.lang || this.lang || "de").slice(0, 2);
            return copy[language] ? language : "de";
        }
        /** Start times of a free time that can still be requested: none in the past, today only from 30 minutes ahead. */
        openChoices(key, free) {
            const now = new Date(), today = dateKey(now), soonest = now.getHours() * 60 + now.getMinutes() + 30;
            return key < today ? [] : timeChoices(free).filter((value) => key > today || minutes(value) >= soonest);
        }
        /** Free times of a day that can still be requested. */
        openWindows(key) {
            return (this.availability?.[key] || []).filter((free) => this.openChoices(key, free).length);
        }
        get choices() {
            const key = dateKey(this.selected);
            return this.openWindows(key).flatMap((free) => this.openChoices(key, free));
        }
        async loadAvailability() {
            this.controller?.abort();
            const controller = new AbortController();
            this.controller = controller;
            const month = dateKey(this.month).slice(0, 7);
            this.availability = null;
            this.loadError = false;
            this.render();
            let timedOut = false;
            const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 8000);
            try {
                const response = await fetch(`/api/calendar-availability/?month=${month}`, {
                    signal: controller.signal, credentials: "omit", cache: "no-store",
                    headers: { Accept: "application/json" },
                });
                if (!response.ok)
                    throw new Error("Availability unavailable");
                const payload = await response.json();
                const count = atNoon(this.month.getFullYear(), this.month.getMonth() + 1, 0).getDate();
                if (payload.month !== month || !payload.days || Object.keys(payload.days).length !== count)
                    throw new Error("Invalid response");
                const days = {};
                for (let day = 1; day <= count; day++) {
                    const key = `${month}-${String(day).padStart(2, "0")}`;
                    const value = payload.days[key];
                    if (!Array.isArray(value) || !value.every(isWindow))
                        throw new Error("Invalid response");
                    days[key] = value;
                }
                if (controller.signal.aborted)
                    return;
                this.availability = days;
                if (this.pickFirstFreeDay())
                    return;
            }
            catch (error) {
                if (controller.signal.aborted && !timedOut)
                    return;
                this.loadError = true;
            }
            finally {
                clearTimeout(timeout);
            }
            this.render();
        }
        /** On first load, move from a closed today to the first requestable day, at most a few months ahead. */
        pickFirstFreeDay() {
            if (!this.autoPick || this.choices.length) {
                this.autoPick = 0;
                return false;
            }
            const count = atNoon(this.month.getFullYear(), this.month.getMonth() + 1, 0).getDate();
            for (let day = this.selected.getDate() + 1; day <= count; day++) {
                const date = atNoon(this.month.getFullYear(), this.month.getMonth(), day);
                if (this.openWindows(dateKey(date)).length) {
                    this.selected = date;
                    this.autoPick = 0;
                    return false;
                }
            }
            if (--this.autoPick === 0)
                return false;
            this.selected = atNoon(this.month.getFullYear(), this.month.getMonth() + 1, 1);
            this.month = this.selected;
            this.loadAvailability();
            return true;
        }
        /** "Anfragen" links on the service cards preselect their meeting format and open the form. */
        onServiceLink(event) {
            const link = event.target.closest?.("a[data-request-format]");
            if (!link || !(link.dataset.requestFormat in copy.de.formats))
                return;
            this.autoPick = 0;
            this.draft.format = link.dataset.requestFormat;
            this.sent = null;
            if (this.choices.length) {
                this.formOpen = true;
                this.render();
                this.renderForm();
            }
            else if (this.formOpen)
                this.renderForm();
        }
        select(date, focus = false) {
            this.autoPick = 0;
            const monthChanged = dateKey(date).slice(0, 7) !== dateKey(this.month).slice(0, 7);
            this.selected = date;
            this.month = atNoon(date.getFullYear(), date.getMonth(), 1);
            if (monthChanged)
                this.loadAvailability();
            else
                this.render();
            if (focus)
                this.shadowRoot.querySelector(`[data-date="${dateKey(date)}"]`)?.focus();
        }
        onClick(event) {
            const button = event.target.closest("button");
            if (!button || button.type === "submit")
                return;
            const action = button.dataset.action;
            if (action === "retry") {
                this.loadAvailability();
                return;
            }
            if (action === "request" || action === "again") {
                this.formOpen = true;
                this.sent = null;
                this.errors = {};
                this.formError = "";
                if (action === "again")
                    this.draft = { ...emptyDraft(), name: this.draft.name, email: this.draft.email, phone: this.draft.phone };
                this.renderForm();
                this.requestBox.querySelector("select, input")?.focus();
                this.requestBox.scrollIntoView?.({ block: "nearest" });
                return;
            }
            if (action === "cancel") {
                this.formOpen = false;
                this.renderForm();
                this.shadowRoot.querySelector('[data-action="request"]')?.focus();
                return;
            }
            if (button.dataset.date) {
                const [year, month, day] = button.dataset.date.split("-").map(Number);
                this.select(atNoon(year, month - 1, day), true);
            }
            else if (action) {
                this.select(action === "today" ? atNoon(this.today.getFullYear(), this.today.getMonth(), this.today.getDate())
                    : atNoon(this.month.getFullYear(), this.month.getMonth() + (action === "next" ? 1 : -1), 1));
                this.shadowRoot.querySelector(`[data-action="${action}"]`)?.focus();
            }
        }
        onKeydown(event) {
            if (!event.target.dataset.date)
                return;
            const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
            if (offset === undefined)
                return;
            event.preventDefault();
            this.select(atNoon(this.selected.getFullYear(), this.selected.getMonth(), this.selected.getDate() + offset), true);
        }
        onInput(event) {
            const field = event.target;
            const name = field.name;
            if (!field.form || !(name in this.draft))
                return;
            this.draft[name] = field.type === "checkbox" ? field.checked : field.value;
            if (this.errors[name]) {
                // Clear a corrected message in place, without rebuilding the form under the cursor.
                delete this.errors[name];
                field.removeAttribute("aria-invalid");
                this.requestBox.querySelector(`#${name}-error`)?.remove();
            }
        }
        validate() {
            const d = this.draft, errors = {};
            if (d.name.trim().length < 2)
                errors.name = "name";
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()))
                errors.email = "email";
            if (d.phone.trim() && !/^[0-9+()/ .-]{5,40}$/.test(d.phone.trim()))
                errors.phone = "phone";
            if (!d.format)
                errors.format = "format";
            if (d.message.trim().length < 10)
                errors.message = "message";
            if (!d.privacy)
                errors.privacy = "privacy";
            return errors;
        }
        async onSubmit(event) {
            event.preventDefault();
            const choices = this.choices;
            if (this.sending || !choices.length)
                return;
            const t = copy[this.language];
            const date = dateKey(this.selected);
            const time = choices.includes(this.draft.time) ? this.draft.time : choices[0];
            this.errors = this.validate();
            this.formError = Object.keys(this.errors).length ? t.errors.summary : "";
            if (this.formError) {
                this.renderForm();
                this.focusFirstError();
                return;
            }
            this.sending = true;
            this.renderForm();
            const d = this.draft;
            try {
                const response = await fetch("/api/calendar-request/", {
                    method: "POST", credentials: "omit", cache: "no-store",
                    headers: { "Content-Type": "application/json", Accept: "application/json" },
                    body: JSON.stringify({
                        date, time, format: d.format, name: d.name.trim(), email: d.email.trim(), phone: d.phone.trim(),
                        message: d.message.trim(), privacy: d.privacy, website: d.website, language: this.language,
                    }),
                });
                if (response.status === 201) {
                    const payload = await response.json().catch(() => ({}));
                    this.sent = { date, time, format: d.format, email: d.email.trim(), confirmed: payload.confirmed === true };
                    this.draft = { ...emptyDraft(), name: d.name, email: d.email, phone: d.phone };
                }
                else if (response.status === 400) {
                    const payload = await response.json().catch(() => ({}));
                    this.errors = Object.fromEntries(Object.keys(payload.errors || {}).filter((key) => key in t.errors).map((key) => [key, key]));
                    this.formError = Object.keys(this.errors).length ? t.errors.summary : t.errors.network;
                    if (this.errors.date || this.errors.time)
                        this.loadAvailability();
                }
                else {
                    this.formError = response.status === 429 ? t.errors.rate : t.errors.network;
                }
            }
            catch (error) {
                this.formError = t.errors.network;
            }
            finally {
                this.sending = false;
            }
            this.renderForm();
            if (this.sent)
                this.requestBox.querySelector(".sent h3")?.focus();
            else
                this.focusFirstError();
        }
        focusFirstError() {
            const first = FIELDS.find((name) => this.errors[name]);
            const target = first ? this.requestBox.querySelector(`[name="${first}"]`) : this.requestBox.querySelector(".form-error");
            target?.focus();
        }
        renderForm() {
            const language = this.language;
            const choices = this.choices;
            this.formKey = `${language}|${dateKey(this.selected)}|${choices.join()}`;
            const t = copy[language];
            if (!this.formOpen) {
                this.requestBox.replaceChildren();
                return;
            }
            const locale = { de: "de-DE", ru: "ru-RU" }[language];
            const longDate = (value) => new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(value);
            if (this.sent) {
                const [year, month, day] = this.sent.date.split("-").map(Number);
                this.requestBox.replaceChildren(h("section", { class: "sent", role: "status", lang: language }, h("span", { class: "check", "aria-hidden": "true" }, "✓"), h("div", {}, h("h3", { tabindex: "-1" }, t.sentTitle), h("p", {}, t.sentText(longDate(atNoon(year, month - 1, day)), this.sent.time)), h("dl", { class: "summary" }, h("dt", {}, t.sentFormat), h("dd", {}, t.formats[this.sent.format] || ""), h("dt", {}, t.sentEmail), h("dd", {}, this.sent.email)), this.sent.confirmed && h("p", {}, t.sentConfirmed), h("h4", {}, t.nextTitle), h("ol", { class: "next-steps" }, ...t.nextSteps.map((step) => h("li", {}, step))), h("button", { type: "button", "data-action": "again" }, t.again))));
                return;
            }
            const free = choices.length > 0;
            const d = this.draft;
            const error = (name) => this.errors[name] && h("p", { class: "field-error", id: `${name}-error` }, t.errors[this.errors[name]]);
            const invalid = (name) => this.errors[name] ? { "aria-invalid": "true", "aria-describedby": `${name}-error` } : {};
            const time = choices.includes(d.time) ? d.time : choices[0] || "";
            const privacyHref = `datenschutz.html${language === "ru" ? "?lang=ru" : ""}`;
            this.requestBox.replaceChildren(h("form", { class: "request-form", lang: language, novalidate: true, "aria-labelledby": "request-title", "aria-busy": String(this.sending) }, h("h3", { id: "request-title" }, free ? t.formTitle(longDate(this.selected)) : t.chooseFreeDay), h("p", { class: "binding" }, t.binding), this.formError && h("p", { class: "form-error", role: "alert", tabindex: "-1" }, this.formError), h("fieldset", { disabled: !free || this.sending }, h("div", { class: "grid" }, h("label", { class: "field" }, t.time, h("select", { name: "time", ...invalid("time") }, ...choices.map((value) => h("option", { value, selected: value === time }, t.timeOption(value)))), error("time"), error("date")), h("fieldset", { class: "field formats", ...invalid("format") }, h("legend", {}, t.format), h("div", { class: "choices" }, ...Object.entries(t.formats).map(([value, label]) => h("label", { class: "choice" }, h("input", { type: "radio", name: "format", value, checked: d.format === value }), h("span", {}, label)))), error("format")), h("label", { class: "field" }, t.name, h("input", { name: "name", autocomplete: "name", maxlength: 120, required: true, value: d.name, ...invalid("name") }), error("name")), h("label", { class: "field" }, t.email, h("input", { name: "email", type: "email", autocomplete: "email", maxlength: 254, required: true, value: d.email, ...invalid("email") }), error("email")), h("label", { class: "field" }, t.phone, h("input", { name: "phone", type: "tel", autocomplete: "tel", maxlength: 40, value: d.phone, ...invalid("phone") }), error("phone"))), h("label", { class: "field" }, t.message, h("span", { class: "hint" }, t.messageHint), h("textarea", { name: "message", rows: 4, maxlength: 2000, required: true, ...invalid("message") }, d.message), error("message")), h("label", { class: "trap", "aria-hidden": "true" }, "Website", h("input", { name: "website", tabindex: "-1", autocomplete: "off", value: d.website })), h("label", { class: "consent" }, h("input", { type: "checkbox", name: "privacy", checked: d.privacy, ...invalid("privacy") }), h("span", {}, `${t.privacy} `, h("a", { href: privacyHref, target: "_blank", rel: "noopener" }, t.privacyLink))), error("privacy"), h("div", { class: "actions" }, h("button", { type: "submit", class: "primary" }, this.sending ? t.sending : t.submit), h("button", { type: "button", "data-action": "cancel" }, t.cancel)))));
            if (time !== d.time)
                d.time = time;
        }
        render() {
            const focused = this.shadowRoot.activeElement?.dataset;
            const focusDate = focused?.date;
            const focusAction = focused?.action;
            const language = this.language;
            const t = copy[language];
            const locale = { de: "de-DE", ru: "ru-RU" }[language];
            const longDate = (date) => new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(date);
            const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(this.month);
            const year = this.month.getFullYear(), month = this.month.getMonth();
            const offset = (this.month.getDay() + 6) % 7;
            const count = atNoon(year, month + 1, 0).getDate();
            const days = Array.from({ length: 42 }, (_, index) => {
                const day = index - offset + 1;
                if (day < 1 || day > count)
                    return h("span", { class: "blank", "aria-hidden": "true" });
                const date = atNoon(year, month, day), key = dateKey(date);
                // Days and times that are over count as closed, like weekends and blocked days.
                const state = !this.availability ? "unknown" : this.openWindows(key).length ? "free" : "closed";
                const chosen = key === dateKey(this.selected);
                return h("button", { type: "button", class: `day ${state}`, "data-date": key, "aria-label": `${longDate(date)}, ${t[state]}`,
                    "aria-pressed": String(chosen), tabindex: chosen ? 0 : -1, "aria-current": key === dateKey(this.today) && "date" }, h("span", {}, String(day)), h("span", { class: "dot", "aria-hidden": "true" }));
            });
            const times = this.openWindows(dateKey(this.selected)).map(([start, end]) => end ? `${start}–${end}` : t.openEnd(start));
            const requestable = this.choices.length > 0;
            this.content.replaceChildren(h("section", { class: "calendar", lang: language, "aria-label": t.title }, h("p", { class: "notice" }, h("span", { class: "badge" }, t.badge), " ", h("span", {}, t.note)), h("div", { class: "layout" }, h("div", { class: "month-view" }, h("div", { class: "toolbar" }, h("h3", { "aria-live": "polite", class: "month-label" }, monthLabel), h("div", { class: "controls" }, h("button", { type: "button", "data-action": "previous", "aria-label": t.previous }, t.back), h("button", { type: "button", "data-action": "today" }, t.today), h("button", { type: "button", "data-action": "next", "aria-label": t.next }, t.forward))), h("div", { class: "weekdays", "aria-hidden": "true" }, ...t.weekdays.map((day) => h("span", {}, day))), h("div", { class: "days", role: "group", "aria-label": monthLabel }, ...days), h("ul", { class: "legend" }, ...["free", "closed"].map((state) => h("li", { class: state }, h("span", { class: "dot", "aria-hidden": "true" }), t[state])))), h("aside", { class: "agenda", "aria-live": "polite" }, h("p", { class: "eyebrow" }, t.selected), h("h3", {}, longDate(this.selected)), h("p", { class: "availability", "aria-busy": String(!this.availability && !this.loadError) }, this.loadError ? t.error : !this.availability ? t.loading : times.length ? t.freeTimes(times) : t.closed), this.loadError && h("button", { type: "button", "data-action": "retry" }, t.retry), requestable && !(this.formOpen && !this.sent) && h("button", { type: "button", class: "primary", "data-action": "request" }, t.requestDay), h("div", { class: "hints" }, h("h4", {}, t.hintTitle), h("ul", {}, ...t.hints.map((hint) => h("li", {}, hint))), h("p", { class: "telegram-lead" }, t.telegramLead), h("a", { class: "telegram", href: TELEGRAM_URL, target: "_blank", rel: "noopener", "aria-label": `${t.telegram} (${t.newWindow})` }, telegramIcon(), h("span", {}, t.telegram)))))));
            this.dataset.ready = "true";
            // Rebuild only when the day, its times or the language changed, so typing is never interrupted.
            if (this.formOpen && !this.sending && this.formKey !== `${language}|${dateKey(this.selected)}|${this.choices.join()}`
                && (!this.sent || !this.formKey.startsWith(`${language}|`)))
                this.renderForm();
            if (focusDate)
                this.shadowRoot.querySelector(`[data-date="${focusDate}"]`)?.focus();
            else if (focusAction) {
                const target = this.shadowRoot.querySelector(`[data-action="${focusAction}"]`)
                    || this.shadowRoot.querySelector('[aria-pressed="true"]');
                target?.focus();
            }
        }
    }
    customElements.define("service-calendar", ServiceCalendar);
})();
