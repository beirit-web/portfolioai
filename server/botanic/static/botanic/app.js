/* Generated from frontend/static-scripts/botanic/app.ts; edit the source. */
document.querySelectorAll(".plant-photo img").forEach(image => {
    const fallback = () => {
        image.hidden = true;
        image.closest(".plant-photo").classList.remove("has-image");
    };
    image.addEventListener("error", fallback);
    if (image.complete && !image.naturalWidth)
        fallback();
});
document.querySelector('.plant-form [aria-invalid="true"]')?.focus();
document.querySelectorAll("form[method=post]").forEach(form => {
    form.addEventListener("submit", event => {
        if (form.dataset.submitting) {
            event.preventDefault();
            return;
        }
        form.dataset.submitting = "true";
        form.setAttribute("aria-busy", "true");
    });
});
addEventListener("pageshow", () => {
    document.querySelectorAll("form[data-submitting]").forEach(form => {
        delete form.dataset.submitting;
        form.removeAttribute("aria-busy");
    });
});
document.addEventListener("click", event => {
    document.querySelectorAll(".snooze-menu[open]").forEach(menu => {
        if (!menu.contains(event.target))
            menu.open = false;
    });
});
document.addEventListener("keydown", event => {
    if (event.key === "Escape")
        document.querySelectorAll(".snooze-menu[open]").forEach(menu => {
            menu.open = false;
            menu.querySelector("summary").focus();
        });
});
/* Weather hints for plants outside. The place comes from the weather page's browser storage
   and goes only to Open-Meteo; the Botanic server never receives it. */
(async () => {
    const panel = document.querySelector(".weather-plan");
    if (!panel)
        return;
    const texts = panel.dataset;
    const list = panel.querySelector("ul");
    const fill = (text, values) => text.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
    const show = (lines) => {
        list.replaceChildren(...lines.map(({ text, kind }) => {
            const item = document.createElement("li");
            item.className = `weather-plan__${kind}`;
            item.textContent = text;
            return item;
        }));
        panel.hidden = false;
    };
    let place = null;
    try {
        place = JSON.parse(localStorage.getItem("weather_cache_v7") || "null");
    }
    catch {
        place = null;
    }
    if (!place || !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) {
        show([{ text: texts.noPlace, kind: "info" }]);
        const link = document.createElement("a");
        link.className = "text-link";
        link.href = texts.weatherUrl;
        link.textContent = texts.choose;
        list.firstElementChild.append(" ", link);
        return;
    }
    const name = String(place.city || "").split(",")[0].trim();
    try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude.toFixed(2)}&longitude=${place.longitude.toFixed(2)}`
            + "&daily=precipitation_sum,temperature_2m_min,temperature_2m_max&past_days=1&forecast_days=3&timezone=auto";
        const response = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(8000) });
        if (!response.ok)
            throw new Error("weather");
        const daily = (await response.json()).daily;
        // Yesterday, today, tomorrow, the day after.
        const values = (key) => (daily?.[key] || []).map((value) => typeof value === "number" ? value : Number.NaN);
        const rain = values("precipitation_sum"), low = values("temperature_2m_min"), high = values("temperature_2m_max");
        if (rain.length < 3)
            throw new Error("weather");
        const lowest = Math.min(low[1], low[2]), highest = Math.max(high[1], high[2]);
        const rainy = rain[0] + rain[1] >= 5;
        const frost = lowest <= 2, hot = highest >= 30;
        const temp = (value) => String(Math.round(value)).replace("-", "−");
        const lines = [];
        if (frost)
            lines.push({ text: fill(texts.frost, { place: name, temp: temp(lowest) }), kind: "frost" });
        if (rainy)
            lines.push({ text: fill(texts.rain, { place: name }), kind: "rain" });
        if (hot)
            lines.push({ text: fill(texts.heat, { place: name, temp: temp(highest) }), kind: "heat" });
        if (!lines.length)
            lines.push({ text: fill(texts.calm, { place: name }), kind: "info" });
        show(lines);
        const row = frost ? ["frost", texts.rowFrost] : rainy ? ["rain", texts.rowRain] : hot ? ["heat", texts.rowHeat] : null;
        if (row)
            document.querySelectorAll("[data-outdoor] .weather-hint").forEach(hint => {
                hint.className = `weather-hint weather-hint--${row[0]}`;
                hint.textContent = row[1];
                hint.hidden = false;
            });
    }
    catch {
        show([{ text: texts.error, kind: "info" }]);
    }
})();
