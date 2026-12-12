import { publicPageUrl } from "./homeConfig.ts";

export function loadServiceCalendar() {
  if (customElements.get("service-calendar") || document.querySelector("script[data-service-calendar]")) return;
  const script = document.createElement("script");
  script.src = publicPageUrl("/static/js/service-calendar.js");
  script.dataset.serviceCalendar = "true";
  script.addEventListener("error", () => script.remove(), { once: true });
  document.head.appendChild(script);
}
