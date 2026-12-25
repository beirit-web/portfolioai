import { createElement, lazy, useState, type ComponentType } from "react";
import type { AuthPanelProps } from "./components/AuthPanel/AuthPanel";
import { stripBase } from "./lib/paths";
import type { CurrentUser } from "./api";

export { stripBase, withBase } from "./lib/paths";
// Der erste Bildschirm kommt mit dem Einstiegsbundle; Fachseiten laden erst bei Bedarf.
export { default as LandingPage } from "./components/LandingPage/LandingPage";

function createPage<Props extends object>(importPage: () => Promise<{ default: ComponentType<Props> }>) {
  let loadedPage: ComponentType<Props> | undefined;
  let pendingPage: Promise<{ default: ComponentType<Props> }> | undefined;

  function preload() {
    pendingPage ??= importPage().then((module) => {
      loadedPage = module.default;
      return module;
    });
    return pendingPage;
  }

  const LazyPage = lazy(preload);

  function Page(props: Props) {
    // Den gewählten Komponententyp während des Besuchs festhalten, damit ein späteres
    // Neurendern den Lazy-Wrapper nicht ersetzt und eine Übung oder ein Formular zurücksetzt.
    const [InitialPage] = useState(() => loadedPage);
    return InitialPage ? createElement(InitialPage, props) : createElement(LazyPage, props);
  }

  return Object.assign(Page, { preload });
}

export const AuthPanel = createPage<AuthPanelProps>(() => import("./components/AuthPanel/AuthPanel"));
export const BotTutor = createPage(() => import("./components/BotTutor/BotTutor"));
export const Dashboard = createPage(() => import("./components/Dashboard/Dashboard"));
export const RecordingPlayer = createPage(() => import("./components/RecordingPlayer/RecordingPlayer"));
export const ImpressumPage = createPage(() => import("./components/ImpressumPage/ImpressumPage"));
export const WordBox = createPage<{ user?: CurrentUser | null }>(() => import("./components/WordBox/WordBox"));
export const ManualPage = createPage(() => import("./components/ManualPage/ManualPage"));
export const SceneLearning = createPage(() => import("./components/SceneLearning/SceneLearning"));
export const QuizMode = createPage(() => import("./components/QuizMode/QuizMode"));
export const DatenschutzPage = createPage<Record<string, never>>(() => import("./components/LegalPages/LegalPages").then((module) => ({ default: module.DatenschutzPage })));
export const KontaktPage = createPage<Record<string, never>>(() => import("./components/LegalPages/LegalPages").then((module) => ({ default: module.KontaktPage })));
export const NutzungsbedingungenPage = createPage<Record<string, never>>(() => import("./components/LegalPages/LegalPages").then((module) => ({ default: module.NutzungsbedingungenPage })));

const preloadAccountDashboard = () => Promise.all([AuthPanel.preload(), Dashboard.preload()]);
const initialRoutes: Record<string, () => Promise<unknown>> = {
  "/learn": SceneLearning.preload,
  "/quiz": QuizMode.preload,
  "/words": WordBox.preload,
  "/recordings": RecordingPlayer.preload,
  "/recordings-archiv": RecordingPlayer.preload,
  "/writing": BotTutor.preload,
  "/dashboard": preloadAccountDashboard,
  "/settings": preloadAccountDashboard,
  "/account": AuthPanel.preload,
  "/manual": ManualPage.preload,
  "/impressum": ImpressumPage.preload,
  "/datenschutz": DatenschutzPage.preload,
  "/nutzungsbedingungen": NutzungsbedingungenPage.preload,
  "/kontakt": KontaktPage.preload
};

export function preloadInitialRoute(pathname: string) {
  // Die erste Seite vor dem Einhängen laden, damit nicht kurz ein Gerüst mit Fußzeile
  // als erstes Layout erscheint. Andere Seiten laden beim Navigieren.
  return initialRoutes[stripBase(pathname)]?.() ?? Promise.resolve();
}
