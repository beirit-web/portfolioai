import AboutPage from "./components/about/AboutPage.tsx";
import { PageShell } from "./components/shared/PageShell.tsx";
import { useI18n } from "./i18n/about.ts";
import { useDocumentMeta, useDocumentStateClasses } from "./hooks/useDocumentState.ts";
import { appRoutes, navigateToAppPath, useBrowserPath } from "./lib/appNavigation.ts";
import { mountSiteApp } from "./lib/mountSiteApp.tsx";

function AboutApp() {
  useDocumentStateClasses();
  useDocumentMeta(appRoutes["/ueber-mich"]);
  const { t, language } = useI18n();
  const [, setPath] = useBrowserPath();

  return (
    <PageShell t={t} activePath="/ueber-mich" onNavigate={path => navigateToAppPath(path, setPath)}>
      <AboutPage t={t} language={language} />
    </PageShell>
  );
}

mountSiteApp(AboutApp);
