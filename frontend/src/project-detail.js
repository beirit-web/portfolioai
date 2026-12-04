import { enhanceProjectPage } from "./lib/enhanceProjectPage.js";
import { loadServiceCalendar } from "./lib/loadServiceCalendar.js";

// Reports arrive as complete HTML; keep the client renderer for older builds.
if (document.querySelector("[data-project-detail-rendered]")) {
  enhanceProjectPage();
  if (document.querySelector("service-calendar")) loadServiceCalendar();
} else {
  import("./project-detail.jsx");
}
