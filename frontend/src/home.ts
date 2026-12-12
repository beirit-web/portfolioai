import type { WaveGridExperience } from "./components/home/hero/WaveGridHero.tsx";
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

const waveRoot = document.querySelector<HTMLElement>(".hero-stage__wave-grid");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const connection = navigator.connection;
let hasInteracted = false;
let animation: WaveGridExperience | undefined;
let animationPending = false;
async function syncAnimation() {
  if (!hasInteracted || reducedMotion.matches || connection?.saveData) {
    animation?.destroy();
    animation = undefined;
    waveRoot?.replaceChildren();
    return;
  }
  if (!waveRoot || animation || animationPending) return;
  animationPending = true;
  try {
    const { createWaveGridExperience } = await import("./components/home/hero/WaveGridHero.tsx");
    if (reducedMotion.matches || connection?.saveData) return;
    const canvas = document.createElement("canvas");
    canvas.className = "hero-stage__wave-grid-canvas";
    waveRoot.append(canvas);
    try {
      animation = createWaveGridExperience(canvas);
      requestAnimationFrame(() => canvas.classList.add("is-ready"));
    } catch {
      canvas.dataset.waveGridError = "true";
    }
  } catch {
    // Keep the static hero usable when the optional animation cannot download.
  } finally {
    animationPending = false;
  }
}
const interactionEvents = ["pointermove", "pointerdown", "keydown"];
function activateAnimation(event: Event) {
  if (!event.isTrusted) return;
  // Browsers can emit a zero-distance pointer event while laying out a page.
  if (event.type === "pointermove" && !(event as PointerEvent).movementX && !(event as PointerEvent).movementY) return;
  hasInteracted = true;
  interactionEvents.forEach(type => removeEventListener(type, activateAnimation));
  void syncAnimation();
}
interactionEvents.forEach(type => addEventListener(type, activateAnimation, { passive: true }));
reducedMotion.addEventListener("change", syncAnimation);
connection?.addEventListener?.("change", syncAnimation);

const heroNext = document.querySelector<HTMLElement>(".hero-stage__next");
heroNext?.addEventListener("click", event => {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const target = document.getElementById("kompetenzen");
  if (!target) return;
  event.preventDefault();
  scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + scrollY - 92), behavior: reducedMotion.matches ? "auto" : "smooth" });
});
