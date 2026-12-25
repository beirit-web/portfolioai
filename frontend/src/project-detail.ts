import { enhanceProjectPage } from "./lib/enhanceProjectPage.ts";

// Berichte kommen als fertiges HTML; der Renderer im Browser bleibt für ältere Builds.
if (document.querySelector("[data-project-detail-rendered]")) {
  enhanceProjectPage();
} else {
  import("./project-detail.tsx");
}
