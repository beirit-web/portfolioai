import React from "react";
import type { Language } from "./types.ts";
import { hydrateRoot } from "react-dom/client";
import HomePortfolioSection from "./components/home/portfolio/HomePortfolioSection.tsx";
import { homeOverviewCopyFor } from "./components/home/homeOverviewCopy.ts";
import { createTranslator, ensureLanguage } from "./i18n/index.ts";

export async function enhanceHomePortfolio(section: HTMLElement, language: Language) {
  await ensureLanguage(language);
  await new Promise<void>(resolve => {
    function Ready({ children }: { children: React.ReactElement }) {
      React.useEffect(() => {
        section.dataset.enhanced = "true";
        resolve();
      }, []);
      return children;
    }
    hydrateRoot(section, <Ready><HomePortfolioSection
    t={createTranslator(language)}
    language={language}
    homeOverviewCopy={homeOverviewCopyFor(language)}
    onNavigate={href => location.assign(href)}
    contentsOnly
    /></Ready>);
  });
}
