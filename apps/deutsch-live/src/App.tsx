// App.css zuerst, damit die Layer-Regeln des Rahmens vor den Stilen der Komponenten stehen.
import "./App.css";
import { Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type MouseEvent } from "react";
import type { AuthPanelProps } from "./components/AuthPanel/AuthPanel";
import {
  ArrowLeft,
  BookOpen,
  Library,
  ClipboardCheck,
  FileText,
  Home,
  LayoutDashboard,
  LogIn,
  Headphones,
  Menu,
  PenLine,
  Settings,
  X
} from "lucide-react";
import { fetchMe, updateSettings, type CurrentUser } from "./api";
import LanguageSwitcher from "./components/LanguageSwitcher/LanguageSwitcher";
import { PageSkeleton } from "./components/UiPrimitives/UiPrimitives";
import { getLocale, isLocale, setLocale as persistLocale, subscribeLocale, type Locale, ui } from "./i18n";
import { useSessionRefresh } from "./lib/useSessionRefresh";
import {
  AuthPanel, BotTutor, Dashboard, DatenschutzPage, ImpressumPage, WordBox,
  KontaktPage, LandingPage, ManualPage, NutzungsbedingungenPage, QuizMode,
  RecordingPlayer, SceneLearning, stripBase, withBase
} from "./routes";
import { notFoundCopy, routeMetadata, updateDocumentMetadata } from "./seo";

export default function App({ initialAccountPanel }: { initialAccountPanel?: ComponentType<AuthPanelProps> } = {}) {
  const AccountPanel = initialAccountPanel || AuthPanel;
  const [path, setPath] = useState(stripBase(location.pathname));
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [dashboardRefresh, setDashboardRefresh] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const mobileMenuRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const previousPathRef = useRef(path);
  const [locale, setLocaleState] = useState<Locale>(getLocale());
  useSessionRefresh(setUser);

  useEffect(() => {
    fetchMe().then((response) => {
      setUser(response.user);
      const profileLocale = response.user?.settings.interfaceLanguage;
      if (isLocale(profileLocale)) {
        void persistLocale(profileLocale).catch(() => undefined);
      }
    }).catch(() => setUser(null)).finally(() => setAccountLoaded(true));
  }, []);

  useEffect(() => subscribeLocale(setLocaleState), []);

  useEffect(() => {
    document.body.classList.toggle("scene-learning-page", path === "/learn");
    return () => document.body.classList.remove("scene-learning-page");
  }, [path]);

  useEffect(() => {
    const onPopState = () => setPath(stripBase(location.pathname));
    addEventListener("popstate", onPopState);
    return () => removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (previousPathRef.current === path) return;
    previousPathRef.current = path;
    setIsMenuOpen(false);
    const frame = requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [path]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isMenuOpen) {
        setIsMenuOpen(false);
        menuToggleRef.current?.focus();
      }
    }
    document.body.classList.toggle("menu-open", isMenuOpen);
    const frame = isMenuOpen
      ? requestAnimationFrame(() => mobileMenuRef.current?.querySelector<HTMLAnchorElement>("a")?.focus())
      : null;
    addEventListener("keydown", onKeyDown);
    return () => {
      document.body.classList.remove("menu-open");
      removeEventListener("keydown", onKeyDown);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    const desktop = matchMedia("(min-width: 1024px)");
    const closeMenuOnDesktop = () => {
      if (!desktop.matches) return;
      if (mobileMenuRef.current?.contains(document.activeElement)) {
        document.querySelector<HTMLSelectElement>(".app-nav__desktop-menu select")?.focus();
      }
      setIsMenuOpen(false);
    };
    desktop.addEventListener("change", closeMenuOnDesktop);
    return () => desktop.removeEventListener("change", closeMenuOnDesktop);
  }, []);

  function navigate(nextPath: string) {
    history.pushState({}, "", withBase(nextPath));
    setPath(nextPath);
    setIsMenuOpen(false);
    if (nextPath === path) mainRef.current?.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  function navigateFromLink(event: MouseEvent<HTMLAnchorElement>, nextPath: string) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(nextPath);
  }

  function refreshDashboard() {
    setDashboardRefresh((value) => value + 1);
  }

  async function changeLocale(nextLocale: Locale) {
    if (!await persistLocale(nextLocale).catch(() => false)) return;
    setUser((currentUser) => currentUser
      ? { ...currentUser, settings: { ...currentUser.settings, interfaceLanguage: nextLocale } }
      : currentUser
    );
    if (user) {
      updateSettings({ interfaceLanguage: nextLocale }).catch(() => undefined);
    }
  }

  const navItems = [
    { path: "/", label: ui.nav.home, icon: Home },
    { path: "/learn", label: ui.nav.learnScenes, icon: BookOpen },
    { path: "/quiz", label: ui.nav.quiz, icon: ClipboardCheck },
    { path: "/words", label: ui.nav.words, icon: Library },
    { path: "/recordings", label: ui.nav.recordings, icon: Headphones },
    { path: "/writing", label: ui.nav.writing, icon: PenLine },
    { path: "/dashboard", label: ui.nav.dashboard, icon: LayoutDashboard },
    { path: "/manual", label: ui.nav.manual, icon: FileText },
    { path: "/settings", label: ui.nav.settings, icon: Settings }
  ] as const;

  const metadata = routeMetadata(path, locale);
  const routeTitle = navItems.find((item) => item.path === path)?.label ?? ({
    "/account": ui.nav.account,
    "/recordings-archiv": ui.nav.recordings,
    "/impressum": "Impressum",
    "/datenschutz": "Datenschutz",
    "/nutzungsbedingungen": "Nutzungsbedingungen",
    "/kontakt": "Kontakt",
    "/feedback": "Feedback"
  } as Record<string, string>)[path] ?? metadata.heading;
  const isLandingPage = path === "/";
  const accountPath = user ? "/settings" : "/account";
  const accountLink = (className: string) => (
    <a className={className} href={withBase(accountPath)} onClick={(event) => navigateFromLink(event, accountPath)}>
      <LogIn aria-hidden="true" />
      <span>{user ? user.username : ui.common.login}</span>
    </a>
  );
  const accessibility = {
    ru: { skip: "Перейти к содержимому", navigation: "Основная навигация", mobileNavigation: "Мобильная навигация" },
    de: { skip: "Zum Inhalt springen", navigation: "Hauptnavigation", mobileNavigation: "Mobile Hauptnavigation" },
    uk: { skip: "Перейти до вмісту", navigation: "Основна навігація", mobileNavigation: "Мобільна навігація" }
  }[locale];

  useEffect(() => {
    updateDocumentMetadata(path, locale);
  }, [path, locale]);

  // /handbuch, /grades und Pfade mit Schrägstrich am Ende leitet schon der Server um.
  const page = useMemo(() => {
    const accountPanel = <AccountPanel user={user} onDashboardRefresh={refreshDashboard} onUserChange={setUser} />;
    if (path === "/learn") return <SceneLearning onProgressSaved={refreshDashboard} user={user} />;
    if (path === "/quiz") return <QuizMode key={user?.id ?? "guest"} accountLoaded={accountLoaded} onAttemptSaved={refreshDashboard} user={user} />;
    if (path === "/words") return <WordBox user={user} />;
    if (path === "/recordings" || path === "/recordings-archiv") return <>
      {path === "/recordings-archiv" && <section className="glass mb-6 rounded-2xl p-6">
        <p>{ui.platformAccount.moveRecordings}</p>
        <a className="underline" href="/deutschlive/recordings">{ui.platformAccount.back}</a>
      </section>}
      <RecordingPlayer user={user} accountLoaded={accountLoaded} />
    </>;
    if (path === "/writing") return <BotTutor user={user} />;
    if (path === "/dashboard" || path === "/settings") {
      return user ? (
        <Dashboard refreshToken={dashboardRefresh} user={user} onSettingsSaved={settings => setUser(current => current?.id === user.id ? { ...current, settings } : current)} />
      ) : accountPanel;
    }
    if (path === "/account") return accountPanel;
    if (path === "/manual") return <ManualPage />;
    if (path === "/impressum") return <ImpressumPage />;
    if (path === "/datenschutz") return <DatenschutzPage />;
    if (path === "/nutzungsbedingungen") return <NutzungsbedingungenPage />;
    if (path === "/kontakt" || path === "/feedback") return <KontaktPage />;
    if (path === "/") return <LandingPage navigate={navigate} />;
    const copy = notFoundCopy(locale);
    return <section className="glass rounded-3xl p-6 sm:p-8">
      <h2 className="text-3xl font-black">{copy.heading}</h2>
      <p className="mt-4 leading-relaxed">{copy.description}</p>
      <a className="mt-6 inline-flex min-h-11 items-center rounded-2xl bg-cyan-500 px-5 py-3 font-bold text-slate-950"
        href={withBase("/")} onClick={(event) => navigateFromLink(event, "/")}>{copy.home}</a>
    </section>;
  }, [path, user, dashboardRefresh, locale, accountLoaded, AccountPanel]);

  return (
    <div className="app-shell">
      <a className="app-skip-link" href="#deutschlive-main">{accessibility.skip}</a>
      <header className="app-shell__header">
        <a
          className="app-project-link"
          href="/projekte"
        >
          <ArrowLeft aria-hidden="true" className="h-5 w-5 shrink-0" />
          {ui.common.projectHome}
        </a>
        <nav aria-label={accessibility.navigation} className="glass app-nav">
          <div className="app-nav__bar">
            <a className="app-nav__brand" href={withBase("/")} onClick={(event) => navigateFromLink(event, "/")}>
              <span aria-hidden="true" className="app-nav__brand-mark"><BookOpen /></span>
              <span className="app-nav__brand-title">
                {ui.common.appName}
              </span>
            </a>

            <label className="app-nav__desktop-menu">
              <Menu aria-hidden="true" />
              <span className="sr-only">{ui.common.openMenu}</span>
              <select
                aria-label={ui.common.openMenu}
                onChange={(event) => navigate(event.target.value)}
                value={navItems.some((item) => item.path === path) ? path : "/"}
              >
                {navItems.map((item) => (
                  <option key={item.path} value={item.path}>{item.label}</option>
                ))}
              </select>
            </label>

            <div className="app-nav__actions">
              <a
                aria-label={ui.common.closeProject}
                className="app-nav__close-project"
                href="/projekte/sprachdienstleistungen"
                title={ui.common.closeProject}
              >
                <X className="h-5 w-5" />
                <span className="hidden pl-2 text-sm font-bold xl:inline">{ui.common.closeProject}</span>
              </a>
              <button
                aria-controls="deutschlive-mobile-menu"
                aria-expanded={isMenuOpen}
                aria-label={isMenuOpen ? ui.common.closeMenu : ui.common.openMenu}
                className="app-nav__menu-button"
                onClick={() => setIsMenuOpen((value) => !value)}
                ref={menuToggleRef}
                type="button"
              >
                {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
              <LanguageSwitcher locale={locale} onLocaleChange={changeLocale} />
              {accountLink("app-nav__account-button hidden lg:inline-flex")}
            </div>
          </div>
        </nav>
      </header>
      <div
        aria-hidden={!isMenuOpen}
        className={`mobile-menu-backdrop ${isMenuOpen ? "is-visible" : ""}`}
        hidden={!isMenuOpen}
        onClick={() => {
          setIsMenuOpen(false);
          menuToggleRef.current?.focus();
        }}
      />

      <nav
        aria-hidden={!isMenuOpen}
        aria-label={accessibility.mobileNavigation}
        className={`mobile-menu ${isMenuOpen ? "is-visible" : "is-hidden"}`}
        hidden={!isMenuOpen}
        id="deutschlive-mobile-menu"
        inert={!isMenuOpen}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== menuToggleRef.current) {
            setIsMenuOpen(false);
          }
        }}
        ref={mobileMenuRef}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = path === item.path;
          return (
            <a
              aria-current={isActive ? "page" : undefined}
              className={`nav-tab ${isActive ? "is-active" : ""}`}
              href={withBase(item.path)}
              key={item.path}
              onClick={(event) => navigateFromLink(event, item.path)}
            >
              <Icon aria-hidden="true" />
              <span>{item.label}</span>
            </a>
          );
        })}
        {accountLink("app-nav__account-button")}
      </nav>

      <main className="app-shell__content" id="deutschlive-main" ref={mainRef} tabIndex={-1}>
        {!isLandingPage && <h1 className="sr-only">{routeTitle}</h1>}
        <Suspense fallback={<PageSkeleton rows={6} />}>
          {page}
        </Suspense>
      </main>

      <footer className="app-footer app-shell__footer site-footer">
        <div className="app-footer__brand">
          <p className="app-footer__product">{ui.common.appName}</p>
          <p className="app-footer__meta">© 2026 Beirit Web · {ui.common.madeInGermany}</p>
        </div>
        <nav className="app-footer__links" aria-label={ui.common.legalAndProductPages}>
          {([
            ["/impressum", "Impressum"],
            ["/datenschutz", "Datenschutz"],
            ["/nutzungsbedingungen", "Nutzungsbedingungen"],
            ["/kontakt", "Kontakt"],
            ["/", ui.common.aboutProject],
            ["/manual", "Handbuch"],
            ["/feedback", "Feedback"]
          ] as const).map(([target, label]) => (
            <a className="app-footer__link footer-link" href={withBase(target)} key={target} onClick={(event) => navigateFromLink(event, target)}>
              {label}
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
}
