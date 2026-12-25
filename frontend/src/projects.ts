import { enhanceProjectPage } from "./lib/enhanceProjectPage.ts";
// Die Übersicht kommt als HTML. Ihre Bedienelemente werden erweitert, ohne sie neu aufzubauen.
const renderedOverview = document.querySelector("[data-projects-rendered]");
if (!renderedOverview || !Array.isArray(window.BEIRIT_HOME_CONFIG?.initialProjects)) {
  // Die bisherige API-gestützte Anwendung bleibt verfügbar, wenn das HTML-Gerüst fehlt,
  // auch bei Builds ohne den Präsentationskatalog des Servers.
  import("./projects.tsx");
} else {
  enhanceProjectPage();
}
