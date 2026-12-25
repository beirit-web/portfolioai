/* Snow and Christmas decoration on the portfolio pages, in the shop and in DeutschLive.
   templates/partials/christmas.html adds this script some time after the page has loaded and
   names the stylesheet in data-styles and the header above the garland in data-header. */
import { SVG, decorate, isSnowSeason, startSnow } from "./snow/flakes";

const LABELS: Record<string, string> = { de: "Schneefall", ru: "Снегопад", uk: "Снігопад" };
// Das Schneeflocken-Symbol wird als Element gebaut, nicht als HTML-Text eingesetzt.
function snowIcon() {
  const svg = document.createElementNS(SVG, "svg");
  const attributes = { viewBox: "0 0 24 24", width: "24", height: "24", fill: "none", stroke: "currentColor",
    "stroke-width": "1.8", "stroke-linecap": "round", "aria-hidden": "true", focusable: "false" };
  for (const [name, value] of Object.entries(attributes)) svg.setAttribute(name, value);
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5M3 10.4l3.4-.9-.9-3.4M21 13.6l-3.4.9.9 3.4M21 10.4l-3.4-.9.9-3.4M3 13.6l3.4.9-.9 3.4");
  svg.append(path);
  return svg;
}

const { styles, header = ".site-header" } = (document.currentScript as HTMLScriptElement | null)?.dataset ?? {};

function addSnow() {
  const root = document.documentElement;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "snow-toggle";
  button.append(snowIcon());
  // The language can change without a new page.
  const label = () => button.setAttribute("aria-label", LABELS[root.lang.slice(0, 2)] || LABELS.de);
  label();
  new MutationObserver(label).observe(root, { attributes: true, attributeFilter: ["lang"] });

  // Am Seitenende sitzt der Knopf über der Fußzeile, statt ihren Text zu verdecken.
  let frame = 0;
  const place = () => {
    frame = 0;
    // Nur eine sichtbare Fußzeile zählt: Die Wohnungssuche hat eine in ihrer zugeklappten Seitenleiste.
    const box = [...document.querySelectorAll(".site-footer")].map((footer) => footer.getBoundingClientRect())
      .find((rect) => rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.left < innerWidth && rect.bottom > 0);
    // Der Knopf bleibt immer im Bild, auch über einer hohen Fußzeile.
    const lift = box ? Math.min(Math.max(0, innerHeight - box.top), innerHeight - 96) : 0;
    button.style.setProperty("--snow-toggle-lift", `${Math.round(lift)}px`);
  };
  const schedule = () => { frame ||= requestAnimationFrame(place); };
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule, { passive: true });
  new ResizeObserver(schedule).observe(document.body);

  document.body.append(button);
  decorate(header);
  startSnow(button);
}

if (styles && isSnowSeason() && typeof document.body.animate === "function") {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = styles;
  // Without its styles the snow would push the page around, so it waits for them.
  link.onload = addSnow;
  document.body.append(link);
}
