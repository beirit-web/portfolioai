import App from "./App.tsx";
import { mountSiteApp } from "./lib/mountSiteApp.tsx";
import { detectInitialLanguage, ensureLanguage } from "./i18n/index.ts";

async function mount() {
  // Den ersten Aufbau durch den Server behalten, während die passende Sprache nachlädt.
  if (document.getElementById("beirit-root")?.dataset.prerenderedLanguage) {
    await ensureLanguage(detectInitialLanguage()).catch(() => {});
  }
  // Ein direkter Aufruf der Kontaktseite soll das ganze Formular samt Fußzeilenposition zeichnen.
  const contactComponents = location.pathname.replace(/\/+$/, "") === "/kontakt"
    ? await Promise.all([
      import("./components/contact/ContactForm.tsx"),
      import("./components/contact/ContactDetails.tsx"),
    ]).then(([form, details]) => ({ Form: form.default, Details: details.default }))
    : undefined;
  mountSiteApp(() => <App contactComponents={contactComponents} />);
}

void mount();
