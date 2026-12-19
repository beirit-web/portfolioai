import App from "./App.tsx";
import { mountSiteApp } from "./lib/mountSiteApp.tsx";
import { detectInitialLanguage, ensureLanguage } from "./i18n/index.ts";

async function mount() {
  // Keep the server's first paint while the matching locale becomes available.
  if (document.getElementById("beirit-root")?.dataset.prerenderedLanguage) {
    await ensureLanguage(detectInitialLanguage()).catch(() => {});
  }
  // A direct contact visit should paint the full form with its footer position.
  const contactComponents = location.pathname.replace(/\/+$/, "") === "/kontakt"
    ? await Promise.all([
      import("./components/contact/ContactForm.tsx"),
      import("./components/contact/ContactDetails.tsx"),
    ]).then(([form, details]) => ({ Form: form.default, Details: details.default }))
    : undefined;
  mountSiteApp(() => <App contactComponents={contactComponents} />);
}

void mount();
