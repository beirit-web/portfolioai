import { useI18n } from "./i18n/useI18n.ts";
import { useDocumentMeta, useDocumentStateClasses } from "./hooks/useDocumentState.ts";
import { usePortfolioProjects } from "./hooks/usePortfolioProjects.ts";
import { navigateToAppPath, useBrowserPath } from "./lib/appNavigation.ts";
import { portfolioSlugFor } from "./components/home/portfolio/portfolioPresentation.ts";
import { PageHero, PageShell } from "./components/shared/PageShell.tsx";
import PortfolioProjectPage from "./components/projects/PortfolioProjectPage.tsx";
import { mountSiteApp } from "./lib/mountSiteApp.tsx";

function ProjectDetailApp() {
  useDocumentStateClasses();
  const { t, language } = useI18n();
  const [path, setPath] = useBrowserPath();
  const slug = path.replace(/^\/(?:projekte|referenzen)\//, "");
  const { items } = usePortfolioProjects(t, { language });
  const item = items.find(item => portfolioSlugFor(item) === slug);
  useDocumentMeta({
    title: `${item?.title || "Projekt"} | Projekte | Beirit Web`,
    description: item?.text || "Portfolio-Projekt mit Beschreibung, Technologien und Live-Demo.",
  });
  const onNavigate = (path: string) => navigateToAppPath(path, setPath);

  return (
    <PageShell t={t} activePath="/projekte" onNavigate={onNavigate}>
      {item ? <PortfolioProjectPage item={item} t={t} language={language} onNavigate={onNavigate} /> : (
        <>
          <PageHero eyebrow="404" title="Projekt nicht gefunden" intro="Diese Referenz wurde nicht gefunden." />
          <div className="section-cta-strip mx-auto mt-8 max-w-7xl px-3 sm:px-8 lg:px-10">
            <a href="/kontakt" className="portfolio-contact-button">{t("home.contact.title")}</a>
          </div>
        </>
      )}
    </PageShell>
  );
}

mountSiteApp(ProjectDetailApp);
