/* Large snowflakes and a garland in the Christmas season, shared by the portfolio and the language services site.
   They never take clicks, start only without the device setting "reduced motion", and a button
   switches them off and on. Each site styles the classes itself. */

/** 1 December to 6 January, by the visitor's clock. */
export function isSnowSeason(now = new Date()) {
  return now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);
}

export const SVG = "http://www.w3.org/2000/svg";
// One arm of each crystal, pointing up from the middle; it is drawn six times.
const ARMS = [
  "M0 0V-44M0-16l-9-8M0-16l9-8M0-29l-8-7M0-29l8-7",
  "M0 0V-44M0-22l-13-11M0-22l13-11M0-12l-7-6M0-12l7-6",
  "M0 0V-34M0-34l-6-6 6-6 6 6zM0-18l-10-5M0-18l10-5",
];
const random = (min: number, max: number) => min + Math.random() * (max - min);

const crystal = (arm: string) => {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "-50 -50 100 100");
  for (let turn = 0; turn < 360; turn += 60) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", arm);
    path.setAttribute("transform", `rotate(${turn})`);
    svg.append(path);
  }
  return svg;
};

const flake = (index: number, count: number) => {
  const element = document.createElement("span");
  const size = random(22, 54);
  element.className = "snowflake";
  element.style.width = element.style.height = `${size}px`;
  // One column per flake, so they spread over the whole width.
  element.style.left = `${((index + random(0.1, 0.9)) / count) * 100}%`;
  element.style.opacity = String(random(0.55, 0.9));
  const svg = crystal(ARMS[index % ARMS.length]);
  element.append(svg);
  // Larger flakes seem closer and fall faster. The negative delay spreads them over the height.
  const duration = random(0.85, 1.15) * (24000 - size * 220);
  element.animate({ transform: ["translateY(-60px)", "translateY(calc(100vh + 60px))"] },
    { duration, delay: -random(0, duration), iterations: Infinity });
  const drift = random(14, 38) * (Math.random() < 0.5 ? -1 : 1);
  const turn = random(40, 120);
  svg.animate({ transform: [`translateX(${-drift}px) rotate(${-turn}deg)`, `translateX(${drift}px) rotate(${turn}deg)`] },
    { duration: random(4000, 7500), direction: "alternate", easing: "ease-in-out", iterations: Infinity });
  return element;
};

/** Hangs the garland below the header; the class lets the styles decorate the logo and title. */
export function decorate(headerSelector: string) {
  const garland = document.createElement("div");
  garland.className = "christmas-garland";
  garland.setAttribute("aria-hidden", "true");
  for (const name of ["one", "two"]) {
    const lights = document.createElement("span");
    lights.className = `christmas-lights christmas-lights--${name}`;
    garland.append(lights);
  }
  // The header's height changes with the screen and with an open menu, and apps may replace it.
  const place = () => {
    const header = document.querySelector<HTMLElement>(headerSelector);
    garland.hidden = !header;
    if (!header) return;
    // A sticky header starts at the top; while scrolled, its offset is the scroll position.
    const start = getComputedStyle(header).position === "sticky" ? 0 : header.offsetTop;
    garland.style.setProperty("--header-end", `${Math.round(start + header.offsetHeight)}px`);
  };
  place();
  document.documentElement.classList.add("is-christmas");
  document.body.append(garland);
  const observer = new ResizeObserver(place);
  observer.observe(document.body);
  const header = document.querySelector(headerSelector);
  if (header) observer.observe(header);
}

/** Lets it snow and gives the button its on/off behaviour. */
export function startSnow(button: HTMLButtonElement) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let snow: HTMLElement | null = null;
  const show = (on: boolean) => {
    button.setAttribute("aria-pressed", String(on));
    // The lights of the garland twinkle only while it snows.
    document.documentElement.classList.toggle("is-snowing", on);
    snow?.remove();
    snow = null;
    if (!on) return;
    const count = innerWidth < 700 ? 12 : 26;
    snow = document.createElement("div");
    snow.className = "snow";
    snow.setAttribute("aria-hidden", "true");
    document.body.append(snow);
    snow.append(...Array.from({ length: count }, (_, index) => flake(index, count)));
  };
  button.addEventListener("click", () => show(!snow));
  reduce.addEventListener("change", () => { if (reduce.matches) show(false); });
  show(!reduce.matches);
}
