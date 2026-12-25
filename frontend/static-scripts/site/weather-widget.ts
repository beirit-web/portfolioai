/** Weather widget: search, loading state and storage. The parts are in ./weather. */
import type { WeatherPayload, StatusPayload } from "./weather/types.ts";
import { getWeatherTexts } from "./weather/texts.ts";
import { formatClock } from "./weather/format.ts";
import { LAST_QUERY_KEY, LAST_CITY_KEY, FORMER_HISTORY_KEYS, readStorage, writeStorage, removeStorage, normalizeQuery, readCache, writeCache } from "./weather/storage.ts";
import { getWeatherWidgetElements, hasRequiredElements } from "./weather/elements.ts";
import { renderInsights } from "./weather/render-insights.ts";
import { renderCurrent } from "./weather/render-current.ts";
import { renderHealthGuidance, renderHealthPlanner } from "./weather/render-health.ts";
import { renderForecast, renderHourly } from "./weather/render-forecast.ts";
import { renderStaticTexts } from "./weather/render-static-texts.ts";
import { findPlace, fetchWeather } from "./weather/api.ts";

const initWeatherWidget = (widget: HTMLElement) => {
  if (!widget || widget.dataset.weatherWidgetInitialized === "true") {
    return;
  }
  widget.dataset.weatherWidgetInitialized = "true";

  const elements = getWeatherWidgetElements(widget);
  if (!hasRequiredElements(elements)) {
    return;
  }

  const { wrap, searchForm, cityInput, statusMsg, loadBtn, detailsPanel, cityNameEl } = elements;

  let widgetInitialized = false;
  let loading = false;
  let controller: AbortController | null = null;
  let typingTimer: number | null = null;
  let forceRefresh: (() => void) | null = null;
  let lastLoadedQuery = "";
  let latestPayload: WeatherPayload | null = null;
  let latestStatus: { type: string } & StatusPayload = { type: "idle" };
  const autoSearchOnInit = widget.dataset.autoSearch === "true";

  const getButtonLabels = () => {
    const texts = getWeatherTexts();
    return {
      loading: texts.loading_button || texts.loading,
      load: texts.load_button || texts.load,
      refresh: texts.refresh_button || texts.refresh,
    };
  };

  const syncButtonLabels = () => {
    if (!loadBtn) return;
    const labels = getButtonLabels();
    const label = loading ? labels.loading : widgetInitialized ? labels.refresh : labels.load;
    const textTarget = loadBtn.querySelector(".text");
    if (textTarget) {
      textTarget.textContent = label;
    } else {
      loadBtn.textContent = label;
    }
  };

  const setLoading = (state: boolean) => {
    loading = state;
    if (loadBtn) {
      loadBtn.disabled = state;
    }
    wrap.setAttribute("aria-busy", state ? "true" : "false");
    syncButtonLabels();
  };

  const setStatusState = (type: string, payload: StatusPayload = {}) => {
    latestStatus = { type, ...payload };
    const texts = getWeatherTexts();
    let message = "";
    if (type === "updated_live") {
      message = `${texts.status_updated_live}: ${formatClock(
        new Date(payload.updatedAt || Date.now()),
        payload.timeZone,
      )}`;
    } else if (type === "updated_cache") {
      message = `${texts.status_updated_cache}: ${formatClock(
        new Date(payload.updatedAt || Date.now()),
        payload.timeZone,
      )}`;
    } else if (type === "searching") {
      message = texts.status_searching;
    } else if (type === "loading") {
      message = texts.status_loading;
    } else if (type === "no_result") {
      message = texts.status_no_result;
    } else if (type === "offline") {
      message = texts.status_offline;
    } else if (type === "error") {
      message = payload.message || texts.status_error;
    } else {
      message = texts.status_idle;
    }
    widget.dataset.status = type;
    if (statusMsg) {
      statusMsg.textContent = message;
    }
  };

  const renderPayload = (payload: WeatherPayload, source: string, updatedAt: number) => {
    latestPayload = payload;
    renderCurrent(elements, payload);
    renderHealthGuidance(elements, payload);
    renderHealthPlanner(elements, payload);
    renderInsights(elements, payload);
    renderForecast(elements, payload);
    renderHourly(elements, payload);
    setStatusState(source === "cache" ? "updated_cache" : "updated_live", {
      updatedAt,
      timeZone: payload.timezone,
    });
  };

  const applyStaticTranslations = () => {
    renderStaticTexts(elements, Boolean(latestPayload));
    syncButtonLabels();
    detailsPanel.hidden = false;
    wrap.classList.remove("is-collapsed");
    if (latestPayload) {
      renderPayload(
        latestPayload,
        latestStatus.type === "updated_cache" ? "cache" : "live",
        latestStatus.updatedAt || Date.now(),
      );
    } else {
      setStatusState(latestStatus.type || "idle", latestStatus);
    }
  };

  const markInitialized = () => {
    if (widgetInitialized) return;
    widgetInitialized = true;
    syncButtonLabels();
    forceRefresh = () => triggerSearch(true);
  };

  const loadCity = async (query: string, force = false) => {
    const normalizedQuery = normalizeQuery(query);
    if (!normalizedQuery || normalizedQuery.length < 2) {
      setStatusState("idle");
      return;
    }

    setLoading(true);
    if (controller) controller.abort();
    const requestController = new AbortController();
    controller = requestController;
    const isCurrent = () => controller === requestController && !requestController.signal.aborted;

    try {
      const cached = !force ? readCache(query) : null;
      if (cached) {
        renderPayload(cached, "cache", cached.ts);
        lastLoadedQuery = normalizedQuery;
        return;
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setStatusState("offline");
        return;
      }

      setStatusState("searching");
      const place = await findPlace(query, requestController.signal);
      if (!isCurrent()) return;

      if (!place) {
        setStatusState("no_result");
        return;
      }

      setStatusState("loading");
      const payload = await fetchWeather(place, requestController.signal);
      if (!isCurrent()) return;

      renderPayload(payload, "live", Date.now());
      writeStorage(LAST_QUERY_KEY, query);
      writeStorage(LAST_CITY_KEY, payload.city);
      writeCache(query, {
        ...payload,
        ts: Date.now(),
      });
      lastLoadedQuery = normalizedQuery;
    } catch (err: any) {
      if (!isCurrent() || err?.name === "AbortError") return;
      console.error(err);
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setStatusState("offline");
      } else {
        setStatusState("error");
      }
    } finally {
      if (controller === requestController) {
        controller = null;
        setLoading(false);
      }
    }
  };

  const triggerSearch = (force = false) => {
    const query = cityInput.value.trim().replace(/\s+/g, " ");
    const normalizedQuery = normalizeQuery(query);
    if (!normalizedQuery || normalizedQuery.length < 2) {
      setStatusState("idle");
      return;
    }
    if (!force && normalizedQuery === lastLoadedQuery && !loading) return;
    loadCity(query, force);
  };

  const loadWeatherWidget = (options: { autoSearch?: boolean } = {}) => {
    const { autoSearch = false } = options;
    markInitialized();
    if (autoSearch) {
      triggerSearch();
    }
  };

  const hydrateInitialCache = (query: string) => {
    const cached = readCache(query);
    if (!cached) return false;
    renderPayload(cached, "cache", cached.ts || Date.now());
    lastLoadedQuery = normalizeQuery(query);
    if (cached.city) {
      cityNameEl.textContent = cached.city;
      writeStorage(LAST_CITY_KEY, cached.city);
    }
    return true;
  };

  FORMER_HISTORY_KEYS.forEach(removeStorage);
  const initialQuery =
    readStorage(LAST_QUERY_KEY) || readStorage(LAST_CITY_KEY) || getWeatherTexts().default_city;
  const initialCityLabel = readStorage(LAST_CITY_KEY) || initialQuery;
  cityInput.value = initialQuery;
  cityNameEl.textContent = initialCityLabel;
  detailsPanel.hidden = false;
  wrap.classList.remove("is-collapsed");
  syncButtonLabels();
  applyStaticTranslations();
  if (!hydrateInitialCache(initialQuery)) {
    setStatusState("idle");
  }

  cityInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      clearTimeout(typingTimer);
      triggerSearch(true);
      return;
    }
    clearTimeout(typingTimer);
  });

  cityInput.addEventListener("input", () => {
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      if (!widgetInitialized) return;
      triggerSearch();
    }, 600);
  });

  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    markInitialized();
    triggerSearch(true);
  });

  if (loadBtn) {
    loadBtn.addEventListener("click", () => {
      if (!widgetInitialized) {
        markInitialized();
        triggerSearch(true);
        return;
      }
      if (forceRefresh) forceRefresh();
    });
  }

  if (autoSearchOnInit || !loadBtn) {
    loadWeatherWidget({ autoSearch: true });
  }
};

const initAllWeatherWidgets = () => {
  document.querySelectorAll<HTMLElement>(".weather-widget").forEach((widget) => {
    initWeatherWidget(widget);
  });
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAllWeatherWidgets, { once: true });
} else {
  initAllWeatherWidgets();
}
