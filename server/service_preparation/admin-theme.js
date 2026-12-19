// Tells the admin stylesheet which design to show. Django's theme switch stores
// "light", "dark" or "auto"; "auto" follows the device. The result is written to
// data-admin-theme, so admin-mobile.css needs each light rule only once.
(() => {
  const root = document.documentElement;
  const deviceDark = window.matchMedia("(prefers-color-scheme: dark)");
  const stored = () => {
    try {
      return localStorage.getItem("theme");
    } catch {
      return null;
    }
  };
  const apply = () => {
    const choice = root.dataset.theme || stored() || "auto";
    const light = choice === "light" || (choice !== "dark" && !deviceDark.matches);
    root.dataset.adminTheme = light ? "light" : "dark";
  };
  apply();
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  deviceDark.addEventListener("change", apply);
})();
