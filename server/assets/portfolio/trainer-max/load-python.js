// Only the sign-up form needs Python. PyScript and MicroPython are large, so
// they load when a visitor comes near the form instead of with the page.
(() => {
  "use strict";
  const form = document.getElementById("form");

  // Until Python listens, Enter in a field must not reload the page.
  form.addEventListener("submit", event => event.preventDefault());

  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    const styles = document.createElement("link");
    styles.rel = "stylesheet";
    styles.href = "vendor/pyscript/core.css";
    const python = document.createElement("script");
    python.type = "module";
    python.src = "vendor/pyscript/core.js";
    document.head.append(styles, python);
  }, { rootMargin: "600px" });
  observer.observe(form);
})();
