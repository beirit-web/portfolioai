import type { Language } from "./types.ts";
import { enhanceProjectPage } from "./lib/enhanceProjectPage.ts";

enhanceProjectPage();

const section = document.getElementById("referenzen");
let portfolioPending: Promise<boolean> | undefined;
function enhancePortfolio() {
  if (!section) return Promise.resolve(false);
  if (portfolioPending) return portfolioPending;
  portfolioPending = (async () => {
  try {
    const { enhanceHomePortfolio } = await import("./home-portfolio.tsx");
    await enhanceHomePortfolio(section, document.documentElement.lang as Language);
    portfolioObserver?.disconnect();
    return true;
  } catch {
    // Native Projekt-Links bleiben nach einem vorübergehenden Modulfehler nutzbar.
    portfolioPending = undefined;
    return false;
  }
  })();
  return portfolioPending;
}
const portfolioObserver = typeof IntersectionObserver === "function"
  ? new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void enhancePortfolio();
    }, { rootMargin: "600px" })
  : null;
if (section) {
  if (portfolioObserver) portfolioObserver.observe(section);
  else void enhancePortfolio();
  section.addEventListener("pointerdown", enhancePortfolio, { passive: true });
  section.addEventListener("focusin", enhancePortfolio);
  section.addEventListener("keydown", async event => {
    if (section.dataset.enhanced === "true") return;
    if (!(event.target as Element).matches(".portfolio-carousel__viewport") || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    // React spielt auch Ereignisse nach, die während der Hydrierung eintreffen. Dieses Ereignis
    // vor dem Root-Listener abfangen, damit die erste Taste genau einmal behandelt wird.
    event.stopImmediatePropagation();
    // Die erste Tastaturaktion bewahren, während das optionale Modul hydriert.
    if (await enhancePortfolio()) {
      section.querySelector(".portfolio-carousel__viewport")?.dispatchEvent(new KeyboardEvent("keydown", { key: event.key, bubbles: true, cancelable: true }));
    }
  }, true);
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const heroNext = document.querySelector<HTMLElement>(".hero-stage__next");
heroNext?.addEventListener("click", event => {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const target = document.getElementById("kompetenzen");
  if (!target) return;
  event.preventDefault();
  scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + scrollY - 92), behavior: reducedMotion.matches ? "auto" : "smooth" });
});
