import { useI18n } from "./i18n/projects.ts";
import { useDocumentMeta, useDocumentStateClasses } from "./hooks/useDocumentState.ts";
import { usePortfolioProjects } from "./hooks/usePortfolioProjects.ts";
import { appRoutes, navigateToAppPath, useBrowserPath } from "./lib/appNavigation.ts";
import { PageShell } from "./components/shared/PageShell.tsx";
import { ProjectsOverviewPage } from "./components/projects/ProjectsOverviewPage.tsx";
import { languageServicesCaseStudy } from "./components/home/portfolio/languageServicesCaseStudy.ts";
import { mountSiteApp } from "./lib/mountSiteApp.tsx";

function ProjectsApp() {
  useDocumentStateClasses();
  useDocumentMeta(appRoutes["/projekte"]);
  const { t, language } = useI18n();
  const [, setPath] = useBrowserPath();
  const { items } = usePortfolioProjects(t, { language });
  const handleNavigate = (path: string) => navigateToAppPath(path, setPath);

  return (
    <PageShell t={t} activePath="/projekte" onNavigate={handleNavigate}>
      <ProjectsOverviewPage items={items.map(item => languageServicesCaseStudy(item, language))} language={language} onNavigate={handleNavigate} />
    </PageShell>
  );
}

mountSiteApp(ProjectsApp);
