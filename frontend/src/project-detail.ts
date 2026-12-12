import { enhanceProjectPage } from "./lib/enhanceProjectPage.ts";
import { loadServiceCalendar } from "./lib/loadServiceCalendar.ts";

// Reports arrive as complete HTML; keep the client renderer for older builds.
if (document.querySelector("[data-project-detail-rendered]")) {
  enhanceProjectPage();
  if (document.querySelector("service-calendar")) loadServiceCalendar();
} else {
  import("./project-detail.tsx");
}
