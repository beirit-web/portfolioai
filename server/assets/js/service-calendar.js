/* Shared, entirely fictional calendar demo. No network, storage or booking API. */
(() => {
  if (customElements.get("service-calendar")) return;
  const stylesheet = new URL("../css/service-calendar.css", document.currentScript.src).href;
  const copy = {
    de: {
      title: "Terminkalender", intro: "Dolmetsch- & Sprachdienstleistungen", badge: "Interaktive Demo",
      note: "Alle Termine und Verfügbarkeiten sind fiktiv. Es werden keine Buchungen übermittelt.",
      previous: "Vorheriger Monat", next: "Nächster Monat", today: "Heute", back: "Zurück", forward: "Weiter",
      free: "Frei", busy: "Beispieltermin", closed: "Keine Termine", selected: "Ausgewählter Tag",
      empty: "Für diesen Tag sind keine Beispieltermine eingetragen.", weekend: "Am Wochenende sind in dieser Demo keine Termine vorgesehen.",
      availability: "Beispiel-Verfügbarkeit: 09:00–17:00 Uhr", hint: "Wähle einen Tag, um die Beispieltermine anzusehen.",
      online: "Online-Sprachmittlung", onsite: "Dolmetschen vor Ort", phone: "Telefonische Sprachmittlung",
      onlinePlace: "Fiktive Videokonferenz", onsitePlace: "Musterstadt · Beispieltermin", phonePlace: "Fiktives Telefongespräch",
      languages: "Deutsch ↔ Russisch", weekdays: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
    },
    ru: {
      title: "Календарь встреч", intro: "Устный перевод и языковые услуги", badge: "Интерактивное демо",
      note: "Все встречи и свободные часы вымышлены. Запросы на запись не отправляются.",
      previous: "Предыдущий месяц", next: "Следующий месяц", today: "Сегодня", back: "Назад", forward: "Далее",
      free: "Свободно", busy: "Пример встречи", closed: "Нет встреч", selected: "Выбранный день",
      empty: "На этот день нет примеров встреч.", weekend: "В этом демо на выходные встречи не запланированы.",
      availability: "Пример свободного времени: 09:00–17:00", hint: "Выберите день, чтобы посмотреть примеры встреч.",
      online: "Онлайн-перевод", onsite: "Устный перевод на месте", phone: "Перевод по телефону",
      onlinePlace: "Вымышленная видеовстреча", onsitePlace: "Пример города · вымышленная встреча", phonePlace: "Вымышленный телефонный разговор",
      languages: "Немецкий ↔ русский", weekdays: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
    },
    uk: {
      title: "Календар зустрічей", intro: "Усний переклад і мовні послуги", badge: "Інтерактивне демо",
      note: "Усі зустрічі та вільні години вигадані. Запити на запис не надсилаються.",
      previous: "Попередній місяць", next: "Наступний місяць", today: "Сьогодні", back: "Назад", forward: "Далі",
      free: "Вільно", busy: "Приклад зустрічі", closed: "Немає зустрічей", selected: "Вибраний день",
      empty: "На цей день немає прикладів зустрічей.", weekend: "У цьому демо на вихідні зустрічі не заплановані.",
      availability: "Приклад вільного часу: 09:00–17:00", hint: "Виберіть день, щоб переглянути приклади зустрічей.",
      online: "Онлайн-переклад", onsite: "Усний переклад на місці", phone: "Переклад телефоном",
      onlinePlace: "Вигадана відеозустріч", onsitePlace: "Приклад міста · вигадана зустріч", phonePlace: "Вигадана телефонна розмова",
      languages: "Німецька ↔ російська", weekdays: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"],
    },
  };
  const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const atNoon = (year, month, day) => new Date(year, month, day, 12);
  const examples = (date) => ({
    2: [{ time: "09:30–10:15", kind: "online" }],
    4: [{ time: "10:00–11:00", kind: "onsite" }, { time: "14:00–14:30", kind: "phone" }],
  })[date.getDay()] || [];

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
      this.render();
    }
    disconnectedCallback() { this.observer?.disconnect(); }
    attributeChangedCallback() { if (this.content) this.render(); }
    get language() {
      const language = (document.documentElement.lang || this.lang || "de").slice(0, 2);
      return copy[language] ? language : "de";
    }
    select(date, focus = false) {
      this.selected = date;
      this.month = atNoon(date.getFullYear(), date.getMonth(), 1);
      this.render();
      if (focus) this.shadowRoot.querySelector(`[data-date="${dateKey(date)}"]`)?.focus();
    }
    onClick(event) {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.dataset.date) {
        const [year, month, day] = button.dataset.date.split("-").map(Number);
        this.select(atNoon(year, month - 1, day), true);
      } else if (button.dataset.action) {
        const action = button.dataset.action;
        this.select(action === "today" ? atNoon(this.today.getFullYear(), this.today.getMonth(), this.today.getDate())
          : atNoon(this.month.getFullYear(), this.month.getMonth() + (action === "next" ? 1 : -1), 1));
        this.shadowRoot.querySelector(`[data-action="${action}"]`)?.focus();
      }
    }
    onKeydown(event) {
      if (!event.target.dataset.date) return;
      const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
      if (offset === undefined) return;
      event.preventDefault();
      this.select(atNoon(this.selected.getFullYear(), this.selected.getMonth(), this.selected.getDate() + offset), true);
    }
    render() {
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
        if (day < 1 || day > count) return '<span class="blank" aria-hidden="true"></span>';
        const date = atNoon(year, month, day), key = dateKey(date);
        const state = [0, 6].includes(date.getDay()) ? "closed" : examples(date).length ? "busy" : "free";
        return `<button type="button" class="day ${state}" data-date="${key}" aria-label="${longDate(date)}, ${t[state]}" aria-pressed="${key === dateKey(this.selected)}" tabindex="${key === dateKey(this.selected) ? 0 : -1}" ${key === dateKey(this.today) ? 'aria-current="date"' : ""}><span>${day}</span><span class="dot" aria-hidden="true"></span></button>`;
      }).join("");
      const events = examples(this.selected);
      const closed = [0, 6].includes(this.selected.getDay());
      this.content.innerHTML = `<section class="calendar" lang="${language}" aria-labelledby="calendar-title">
        <header><div><p class="eyebrow">${t.intro}</p><h2 id="calendar-title">${t.title}</h2></div><span class="badge">${t.badge}</span></header>
        <p class="notice">${t.note}</p>
        <div class="layout"><div class="month-view">
          <div class="toolbar"><h3 aria-live="polite" class="month-label">${monthLabel}</h3><div class="controls">
            <button type="button" data-action="previous" aria-label="${t.previous}">${t.back}</button><button type="button" data-action="today">${t.today}</button><button type="button" data-action="next" aria-label="${t.next}">${t.forward}</button>
          </div></div>
          <div class="weekdays" aria-hidden="true">${t.weekdays.map(day => `<span>${day}</span>`).join("")}</div>
          <div class="days" role="group" aria-label="${monthLabel}">${days}</div>
          <ul class="legend">${["free", "busy", "closed"].map(state => `<li class="${state}"><span class="dot" aria-hidden="true"></span>${t[state]}</li>`).join("")}</ul>
        </div><aside class="agenda" aria-live="polite"><p class="eyebrow">${t.selected}</p><h3>${longDate(this.selected)}</h3>
          ${events.length ? `<ul class="events">${events.map(event => `<li><strong class="time">${event.time}</strong><h4>${t[event.kind]}</h4><p>${t[event.kind + "Place"]}</p><p>${t.languages}</p></li>`).join("")}</ul>` : `<p class="empty">${closed ? t.weekend : t.empty}</p>${closed ? "" : `<p class="availability">${t.availability}</p>`}`}
          <p class="hint">${t.hint}</p>
        </aside></div>
      </section>`;
      this.dataset.ready = "true";
    }
  }
  customElements.define("service-calendar", ServiceCalendar);
})();
