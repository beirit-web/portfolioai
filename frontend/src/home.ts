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
    // Native project links remain usable after a transient module failure.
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
    // React also replays events received while hydrating. Capture this event
    // before its root listener so the first key is handled exactly once.
    event.stopImmediatePropagation();
    // Preserve the first keyboard action while the optional module hydrates.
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
