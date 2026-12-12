/* Generated from frontend/static-scripts/site/service-calendar.ts; edit the source. */
/* Shared availability calendar. Individual appointments stay on the server. */
(() => {
    if (customElements.get("service-calendar"))
        return;
    const stylesheet = new URL("../css/service-calendar.css", document.currentScript.src).href;
    const copy = {
        de: {
            title: "Terminkalender", intro: "Dolmetsch- & Sprachdienstleistungen", badge: "Interaktive Demo",
            note: "Demo-Kalender. Es werden keine Buchungen übermittelt.",
            previous: "Vorheriger Monat", next: "Nächster Monat", today: "Heute", back: "Zurück", forward: "Weiter",
            free: "Verfügbar", closed: "Nicht verfügbar", selected: "Ausgewählter Tag",
            availableFrom: (time) => `Frei ab ${time} Uhr`,
            loading: "Verfügbarkeit wird geladen …", error: "Verfügbarkeit derzeit nicht abrufbar.", retry: "Erneut versuchen", unknown: "Verfügbarkeit ausstehend",
            weekdays: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
        },
        ru: {
            title: "Календарь встреч", intro: "Устный перевод и языковые услуги", badge: "Интерактивное демо",
            note: "Демо-календарь. Запросы на запись не отправляются.",
            previous: "Предыдущий месяц", next: "Следующий месяц", today: "Сегодня", back: "Назад", forward: "Далее",
            free: "Доступно", closed: "Недоступно", selected: "Выбранный день",
            availableFrom: (time) => `Свободно с ${time}`,
            loading: "Загрузка свободного времени …", error: "Свободное время сейчас недоступно.", retry: "Повторить", unknown: "Ожидание свободного времени",
            weekdays: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
        },
        uk: {
            title: "Календар зустрічей", intro: "Усний переклад і мовні послуги", badge: "Інтерактивне демо",
            note: "Демо-календар. Запити на запис не надсилаються.",
            previous: "Попередній місяць", next: "Наступний місяць", today: "Сьогодні", back: "Назад", forward: "Далі",
            free: "Доступно", closed: "Недоступно", selected: "Вибраний день",
            availableFrom: (time) => `Вільно з ${time}`,
            loading: "Завантаження вільного часу …", error: "Вільний час зараз недоступний.", retry: "Спробувати ще раз", unknown: "Очікування вільного часу",
            weekdays: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"],
        },
    };
    const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const atNoon = (year, month, day) => new Date(year, month, day, 12);
    class ServiceCalendar extends HTMLElement {
        static get observedAttributes() { return ["lang"]; }
        connectedCallback() {
            if (!this.shadowRoot) {
                this.today = new Date();
                this.selected = atNoon(this.today.getFullYear(), this.today.getMonth(), this.today.getDate());
                this.month = atNoon(this.selected.getFullYear(), this.selected.getMonth(), 1);
                const root = this.attachShadow({ mode: "open" });
                const link = document.createElement("link");
                link.rel = "stylesheet";
                link.href = stylesheet;
                this.content = document.createElement("div");
                root.append(link, this.content);
                root.addEventListener("click", (event) => this.onClick(event));
                root.addEventListener("keydown", (event) => this.onKeydown(event));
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
                    if (value !== null && (typeof value !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)))
                        throw new Error("Invalid response");
                    days[key] = value;
                }
                if (controller.signal.aborted)
                    return;
                this.availability = days;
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
        select(date, focus = false) {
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
            if (!button)
                return;
            if (button.dataset.action === "retry") {
                this.loadAvailability();
                return;
            }
            if (button.dataset.date) {
                const [year, month, day] = button.dataset.date.split("-").map(Number);
                this.select(atNoon(year, month - 1, day), true);
            }
            else if (button.dataset.action) {
                const action = button.dataset.action;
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
        render() {
            const focused = this.shadowRoot.activeElement?.dataset;
            const focusDate = focused?.date;
            const focusAction = focused?.action;
            const language = this.language;
            const t = copy[language];
            const locale = { de: "de-DE", ru: "ru-RU", uk: "uk-UA" }[language];
            const longDate = (date) => new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(date);
            const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(this.month);
            const year = this.month.getFullYear(), month = this.month.getMonth();
            const offset = (this.month.getDay() + 6) % 7;
            const count = atNoon(year, month + 1, 0).getDate();
            const days = Array.from({ length: 42 }, (_, index) => {
                const day = index - offset + 1;
                if (day < 1 || day > count)
                    return '<span class="blank" aria-hidden="true"></span>';
                const date = atNoon(year, month, day), key = dateKey(date);
                const state = !this.availability ? "unknown" : this.availability[key] === null ? "closed" : "free";
                return `<button type="button" class="day ${state}" data-date="${key}" aria-label="${longDate(date)}, ${t[state]}" aria-pressed="${key === dateKey(this.selected)}" tabindex="${key === dateKey(this.selected) ? 0 : -1}" ${key === dateKey(this.today) ? 'aria-current="date"' : ""}><span>${day}</span><span class="dot" aria-hidden="true"></span></button>`;
            }).join("");
            const time = this.availability?.[dateKey(this.selected)];
            this.content.innerHTML = `<section class="calendar" lang="${language}" aria-labelledby="calendar-title">
        <header><div><p class="eyebrow">${t.intro}</p><h2 id="calendar-title">${t.title}</h2></div><span class="badge">${t.badge}</span></header>
        <p class="notice">${t.note}</p>
        <div class="layout"><div class="month-view">
          <div class="toolbar"><h3 aria-live="polite" class="month-label">${monthLabel}</h3><div class="controls">
            <button type="button" data-action="previous" aria-label="${t.previous}">${t.back}</button><button type="button" data-action="today">${t.today}</button><button type="button" data-action="next" aria-label="${t.next}">${t.forward}</button>
          </div></div>
          <div class="weekdays" aria-hidden="true">${t.weekdays.map((day) => `<span>${day}</span>`).join("")}</div>
          <div class="days" role="group" aria-label="${monthLabel}">${days}</div>
          <ul class="legend">${["free", "closed"].map(state => `<li class="${state}"><span class="dot" aria-hidden="true"></span>${t[state]}</li>`).join("")}</ul>
        </div><aside class="agenda" aria-live="polite"><p class="eyebrow">${t.selected}</p><h3>${longDate(this.selected)}</h3>
          <p class="availability" aria-busy="${!this.availability && !this.loadError}">${this.loadError ? t.error : !this.availability ? t.loading : time === null ? t.closed : t.availableFrom(time)}</p>
          ${this.loadError ? `<button type="button" data-action="retry">${t.retry}</button>` : ""}
        </aside></div>
      </section>`;
            this.dataset.ready = "true";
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
