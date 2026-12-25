/* Generated from frontend/static-scripts/site/snow.ts; edit the source. */
"use strict";
(() => {
  // site/snow/flakes.ts
  function isSnowSeason(now = /* @__PURE__ */ new Date()) {
    return now.getMonth() === 11 || now.getMonth() === 0 && now.getDate() <= 6;
  }
  var SVG = "http://www.w3.org/2000/svg";
  var ARMS = [
    "M0 0V-44M0-16l-9-8M0-16l9-8M0-29l-8-7M0-29l8-7",
    "M0 0V-44M0-22l-13-11M0-22l13-11M0-12l-7-6M0-12l7-6",
    "M0 0V-34M0-34l-6-6 6-6 6 6zM0-18l-10-5M0-18l10-5"
  ];
  var random = (min, max) => min + Math.random() * (max - min);
  var crystal = (arm) => {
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
  var flake = (index, count) => {
    const element = document.createElement("span");
    const size = random(22, 54);
    element.className = "snowflake";
    element.style.width = element.style.height = `${size}px`;
    element.style.left = `${(index + random(0.1, 0.9)) / count * 100}%`;
    element.style.opacity = String(random(0.55, 0.9));
    const svg = crystal(ARMS[index % ARMS.length]);
    element.append(svg);
    const duration = random(0.85, 1.15) * (24e3 - size * 220);
    element.animate(
      { transform: ["translateY(-60px)", "translateY(calc(100vh + 60px))"] },
      { duration, delay: -random(0, duration), iterations: Infinity }
    );
    const drift = random(14, 38) * (Math.random() < 0.5 ? -1 : 1);
    const turn = random(40, 120);
    svg.animate(
      { transform: [`translateX(${-drift}px) rotate(${-turn}deg)`, `translateX(${drift}px) rotate(${turn}deg)`] },
      { duration: random(4e3, 7500), direction: "alternate", easing: "ease-in-out", iterations: Infinity }
    );
    return element;
  };
  function decorate(headerSelector) {
    const garland = document.createElement("div");
    garland.className = "christmas-garland";
    garland.setAttribute("aria-hidden", "true");
    for (const name of ["one", "two"]) {
      const lights = document.createElement("span");
      lights.className = `christmas-lights christmas-lights--${name}`;
      garland.append(lights);
    }
    const place = () => {
      const header3 = document.querySelector(headerSelector);
      garland.hidden = !header3;
      if (!header3) return;
      const start = getComputedStyle(header3).position === "sticky" ? 0 : header3.offsetTop;
      garland.style.setProperty("--header-end", `${Math.round(start + header3.offsetHeight)}px`);
    };
    place();
    document.documentElement.classList.add("is-christmas");
    document.body.append(garland);
    const observer = new ResizeObserver(place);
    observer.observe(document.body);
    const header2 = document.querySelector(headerSelector);
    if (header2) observer.observe(header2);
  }
  function startSnow(button) {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let snow = null;
    const show = (on) => {
      button.setAttribute("aria-pressed", String(on));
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
    reduce.addEventListener("change", () => {
      if (reduce.matches) show(false);
    });
    show(!reduce.matches);
  }

  // site/snow.ts
  var LABELS = { de: "Schneefall", ru: "Снегопад", uk: "Снігопад" };
  function snowIcon() {
    const svg = document.createElementNS(SVG, "svg");
    const attributes = {
      viewBox: "0 0 24 24",
      width: "24",
      height: "24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.8",
      "stroke-linecap": "round",
      "aria-hidden": "true",
      focusable: "false"
    };
    for (const [name, value] of Object.entries(attributes)) svg.setAttribute(name, value);
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5M3 10.4l3.4-.9-.9-3.4M21 13.6l-3.4.9.9 3.4M21 10.4l-3.4-.9.9-3.4M3 13.6l3.4.9-.9 3.4");
    svg.append(path);
    return svg;
  }
  var { styles, header = ".site-header" } = document.currentScript?.dataset ?? {};
  function addSnow() {
    const root = document.documentElement;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "snow-toggle";
    button.append(snowIcon());
    const label = () => button.setAttribute("aria-label", LABELS[root.lang.slice(0, 2)] || LABELS.de);
    label();
    new MutationObserver(label).observe(root, { attributes: true, attributeFilter: ["lang"] });
    let frame = 0;
    const place = () => {
      frame = 0;
      const box = [...document.querySelectorAll(".site-footer")].map((footer) => footer.getBoundingClientRect()).find((rect) => rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.left < innerWidth && rect.bottom > 0);
      const lift = box ? Math.min(Math.max(0, innerHeight - box.top), innerHeight - 96) : 0;
      button.style.setProperty("--snow-toggle-lift", `${Math.round(lift)}px`);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(place);
    };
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
    link.onload = addSnow;
    document.body.append(link);
  }
})();
