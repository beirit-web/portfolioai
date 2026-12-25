import "./styles/layers.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { preloadInitialRoute } from "./routes";
import { prepareInitialLocale } from "./i18n";
import "./styles/main.css";
import "../../../server/assets/css/footer-links.css";

async function mount() {
  await Promise.all([prepareInitialLocale(), preloadInitialRoute(location.pathname)]);
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

void mount();
