import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, Bookmark, Database, Filter, Home, Info, LayoutDashboard, List, LogOut, Menu, User, X } from "lucide-react";
import "./styles.css";
import "./enhancements.css";
import "../../../server/assets/css/footer-links.css";
import { apiRequest, type ApiError } from "./api.ts";
import { navigateTo, useRoute } from "./routes.ts";
import { sampleListings } from "./demoData.ts";
import { useCollection } from "./useCollection.ts";
import { useHousingSearch } from "./useHousingSearch.ts";
import ProfilesSection from "./ProfilesSection.tsx";
import LakeStatus from "./LakeStatus.tsx";
import { useLakeOffers } from "./useLakeOffers.ts";
import WishesPanel, { ProfileWishes } from "./WishesPanel.tsx";
import SavedSection from "./SavedSection.tsx";
import { useSavedListings } from "./useSavedListings.ts";
import { useWishes } from "./useWishes.ts";
import { matchListing, profileWishes } from "./matchScore.ts";
import { isDemo, isIndividual, searchableText } from "./listingUtils.ts";
import type { Listing, Route, SearchProfile, Session, Source } from "./types.ts";
import { useListings } from "./useListings.ts";
import LoginPage from "./LoginPage.tsx";
import ApiStatusBanner from "./ApiStatusBanner.tsx";
import SearchControls, { ActiveFilters, countFilters } from "./SearchControls.tsx";
import ListingCard from "./ListingCard.tsx";
import LocationRanking from "./LocationRanking.tsx";
import SourcesSection from "./SourcesSection.tsx";
import InformationSection from "./InformationSection.tsx";

const navItems: { id: Route; path: string; label: string; icon: typeof Home }[] = [
  { id: "dashboard", path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "listings", path: "/apartments", label: "Angebote", icon: List },
  { id: "profiles", path: "/search-profiles", label: "Suchprofile", icon: Filter },
  { id: "saved", path: "/saved", label: "Merkliste", icon: Bookmark },
  { id: "sources", path: "/sources", label: "Quellen", icon: Database },
  { id: "information", path: "/information", label: "Information", icon: Info },
];

/** Cards shown at once; the lake list can hold several hundred. */
const PAGE = 30;
const listedAt = (listing: Listing) => new Date(listing.published_at || listing.created_at || NaN);

function App() {
  const route = useRoute();
  const previousRoute = useRef(route);
  const [accountHandoff, setAccountHandoff] = useState(new URLSearchParams(location.search).get("accountLogin") === "1");
  const [handoffError, setHandoffError] = useState("");
  const [token, setToken] = useState(() => new URLSearchParams(location.search).get("accountLogin") === "1" ? "" : localStorage.getItem("token") || "");
  const [currentUser, setCurrentUser] = useState(localStorage.getItem("username") || "");
  const [reload, setReload] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const search = useHousingSearch();
  const { draft, setDraft, filters, sort, setSort } = search;
  const account = useListings(token, reload);
  const { status } = account;
  const lake = useLakeOffers(token);
  // The owner sees the real lake offers; every other account without own offers sees the demo.
  const demoMode = status === "demo" || status === "live" && !lake.loading && !lake.error && !lake.owner && !account.listings.some(isIndividual);
  const listings = useMemo(() => lake.owner ? [...account.listings, ...lake.results]
    : demoMode && token ? [...account.listings, ...sampleListings] : account.listings, [account.listings, lake.owner, lake.results, demoMode, token]);
  const [shown, setShown] = useState(PAGE);
  const sources = useCollection<Source>("sources/?ordering=name", token);
  const saved = useSavedListings(token);
  const [wishes, setWishes] = useWishes();
  const [profileReload, setProfileReload] = useState(0);
  const [profileId, setProfileId] = useState("");
  const profiles = useCollection<SearchProfile>("search-profiles/?ordering=name", token, profileReload);
  const profile = profiles.entries.find(entry => String(entry.id) === profileId) ?? profiles.entries[0];

  useEffect(() => {
    if (!accountHandoff) return;
    const controller = new AbortController();
    apiRequest<Session>("account-session/", { signal: controller.signal }).then(data => {
      if (controller.signal.aborted) return;
      setToken(data.token); setCurrentUser(data.username);
      localStorage.setItem("token", data.token); localStorage.setItem("username", data.username);
      const url = new URL(location.href);
      url.searchParams.delete("accountLogin");
      history.replaceState(null, "", url);
      setAccountHandoff(false);
      if (route === "login" || route === "register") navigateTo("/dashboard");
    }).catch((error: ApiError) => {
      if (error.name !== "AbortError") { setHandoffError(error.message); setAccountHandoff(false); }
    });
    return () => controller.abort();
  }, [accountHandoff]);

  useEffect(() => {
    if (token) localStorage.setItem("token", token);
    else { localStorage.removeItem("token"); localStorage.removeItem("username"); }
  }, [token]);
  useEffect(() => {
    setMobileNavOpen(false);
    if (previousRoute.current === route) return;
    // Profiles may have been edited on the page that is being left.
    if (previousRoute.current === "profiles") setProfileReload(value => value + 1);
    previousRoute.current = route;
    const frame = requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>(".workspace h1, .login-panel h1");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [route]);
  const offers = useMemo(() => listings.filter(isIndividual), [listings]);
  const sourceLinks = useMemo(() => listings.filter(listing => ["search_page", "collection_page"].includes(listing.listing_kind ?? "")), [listings]);
  const cities = useMemo(() => ["all", ...new Set([...offers.flatMap(listing => listing.city || []), ...(filters.city !== "all" ? [filters.city] : [])])], [offers, filters.city]);
  const activeWishes = useMemo(() => token ? (profile ? profileWishes(profile) : null) : wishes, [token, profile, wishes]);
  const matches = useMemo(() => new Map(offers.map(listing => [listing.id, matchListing(listing, activeWishes)])), [offers, activeWishes]);
  const visible = useMemo(() => offers
    .filter(listing => filters.city === "all" || listing.city === filters.city)
    .filter(listing => !filters.hideDemo || !isDemo(listing))
    .filter(listing => filters.showOther || !listing.offer_kind)
    .filter(listing => filters.maxColdRent === "" || listing.cold_rent != null && Number(listing.cold_rent) <= Number(filters.maxColdRent))
    .filter(listing => filters.maxBudget === "" || (listing.warm_rent ?? listing.cold_rent) != null && Number(listing.warm_rent ?? listing.cold_rent) <= Number(filters.maxBudget))
    .filter(listing => !filters.socialOnly || listing.social_housing)
    .filter(listing => !filters.query.trim() || searchableText(listing).includes(filters.query.trim().toLowerCase()))
    .sort((a, b) => {
      if (sort === "newest") return Number(listedAt(b)) - Number(listedAt(a));
      if (sort === "rent") return Number(a.warm_rent ?? a.cold_rent ?? Infinity) - Number(b.warm_rent ?? b.cold_rent ?? Infinity);
      if (sort === "area") return Number(b.living_area || 0) - Number(a.living_area || 0);
      if (sort === "rooms") return Number(b.rooms || 0) - Number(a.rooms || 0);
      if (sort === "social") return Number(Boolean(b.social_housing)) - Number(Boolean(a.social_housing));
      return (matches.get(b.id)?.score ?? -1) - (matches.get(a.id)?.score ?? -1) || Number(listedAt(b)) - Number(listedAt(a));
    }), [offers, filters, sort, matches]);
  useEffect(() => setShown(PAGE), [filters, sort, route]);
  const actual = offers.filter(listing => (demoMode || !isDemo(listing)) && listing.status !== "archived");
  const stats = {
    new: actual.filter(listing => listing.status === "new").length,
    social: actual.filter(listing => listing.social_housing).length,
    contacted: actual.filter(listing => ["contacted", "viewing", "application_sent"].includes(listing.status)).length,
    count: actual.length,
    cities: new Set(actual.map(listing => listing.city).filter(Boolean)).size,
  };

  async function logout() {
    setLogoutError(""); setLoggingOut(true);
    try {
      await apiRequest("logout/", { token, method: "POST" });
    } catch (caught) {
      const error = caught as ApiError;
      if (error.status !== 401 && error.status !== 403) { setLogoutError(error.message); setLoggingOut(false); return; }
    }
    setToken(""); setCurrentUser(""); search.reset();
    setLoggingOut(false); navigateTo("/login");
  }
  const go = (path: string) => { setMobileNavOpen(false); setLogoutError(""); navigateTo(path); };

  async function enterDemo() {
    if (token) {
      try { await apiRequest("logout/", { token, method: "POST" }); }
      catch (caught) {
        const error = caught as ApiError;
        if (error.status !== 401 && error.status !== 403) throw error;
      }
    }
    setToken(""); setCurrentUser("");
    search.reset(); go("/dashboard");
  }

  if (accountHandoff) return <main className="login-page"><section className="login-panel" role="status">Anmeldung wird übernommen…</section></main>;
  if (handoffError) return <main className="login-page"><section className="login-panel"><p role="alert">{handoffError}</p><a href="/login/?next=/wohnungssuche/dashboard">Erneut anmelden</a></section></main>;
  if (route === "login" || route === "register") return <LoginPage key={route} mode={route} onDemo={enterDemo} onLogin={(nextToken, username) => {
    setToken(nextToken); setCurrentUser(username); localStorage.setItem("token", nextToken);
    localStorage.setItem("username", username); go("/dashboard");
  }} />;

  return <main className="app-shell">
    <button className="mobile-menu-button" type="button" aria-label={mobileNavOpen ? "Navigation-Menü schließen" : "Navigation-Menü öffnen"}
      aria-expanded={mobileNavOpen} aria-controls="housing-mobile-navigation" onClick={() => setMobileNavOpen(open => !open)}>
      {mobileNavOpen ? <X size={20} /> : <Menu size={20} />} Menü
    </button>
    <aside className={mobileNavOpen ? "sidebar open" : "sidebar"}>
      <div className="brand"><Home size={28} /><div><strong>Wohnungssuche Bodensee</strong><span>Privates Suchwerkzeug</span></div></div>
      <nav aria-label="Hauptnavigation">{navItems.map(item => {
        const Icon = item.icon;
        return <button key={item.id} className={route === item.id ? "active" : ""} type="button" onClick={() => go(item.path)}><Icon size={18} />{item.label}</button>;
      })}</nav>
      <div className="sidebar-footer site-footer" data-footer-tone="dark">{token ? <>
        <div className="user-chip"><User size={16} /><span>{currentUser || "Angemeldet"}</span></div>
        <button className="sidebar-action" type="button" onClick={logout} disabled={loggingOut}><LogOut size={16} />Abmelden</button>
        {logoutError && <p className="error" role="alert">{logoutError}</p>}
      </> : <>
        <button className="sidebar-action" type="button" onClick={() => go("/login")}><User size={16} />Login</button>
        <button className="sidebar-action" type="button" onClick={() => go("/register")}><User size={16} />Registrieren</button>
      </>}</div>
    </aside>
    <section className="workspace">
      <a className="workspace-portfolio-link" href="/projekte"><ArrowLeft size={16} aria-hidden="true" />Alle Projekte</a>
      {(route === "dashboard" || route === "listings") && <>
        <header className="page-header"><div><h1>{route === "dashboard" ? "Dashboard" : "Angebote"}</h1>
          <p>{route === "dashboard" ? (demoMode ? "Sag, was du suchst, und sieh sofort, welche Wohnung am besten passt." : "Deine Wohnungsangebote im Überblick. Gespeicherte Suchseiten findest du unter Quellen.") : "Durchsuche und sortiere einzelne Wohnungsangebote. Suchseiten findest du unter Quellen."}</p></div>
          <div className="header-actions">
            {(route === "dashboard" || !demoMode) && <button className="secondary" type="button" onClick={() => go(demoMode ? "/apartments" : "/sources")}>{demoMode ? <List size={17} /> : <Database size={17} />}{demoMode ? "Beispielangebote ansehen" : "Suchquellen ansehen"}</button>}
            <button className="primary" type="button" onClick={() => go(token ? "/search-profiles" : "/register")}><Filter size={17} />{token ? "Suchprofile bearbeiten" : "Eigenes Suchprofil erstellen"}</button>
          </div>
        </header>
        {!(lake.owner && status === "live") && <ApiStatusBanner status={demoMode ? "demo" : status} signedIn={Boolean(token)} onRetry={() => setReload(value => value + 1)} onLogin={() => go("/login")} />}
        {lake.owner && <LakeStatus lake={lake} showOther={filters.showOther} />}
        {lake.error && !lake.owner && <p className="error" role="alert">{lake.error}</p>}
        {(token ? offers.length > 0 || route === "listings" : true) && (token ? <ProfileWishes profiles={profiles} selected={profile?.id} onSelect={setProfileId} onEdit={() => go("/search-profiles")} />
          : <WishesPanel wishes={wishes} onChange={setWishes} cities={cities.filter(city => city !== "all")} />)}
        {sourceLinks.length > 0 && <section className="status-banner source-summary"><div><strong>{sourceLinks.length} gespeicherte Suchseiten</strong><p>Diese Links öffnen Angebotsübersichten. Sie werden separat unter Quellen angezeigt und zählen nicht als Wohnungsangebote.</p></div><button className="secondary" type="button" onClick={() => go("/sources")}><Database size={17} />Zu den Suchquellen</button></section>}
        {route === "dashboard" && !lake.owner && offers.length > 0 && <ul className="summary-line" aria-label={demoMode ? "Demo-Überblick" : "Angebotsübersicht"}>
          <li><strong>{stats.count}</strong> {demoMode ? "Beispielwohnungen" : "Einzelangebote"}</li><li><strong>{stats.new}</strong> neu</li>
          <li><strong>{stats.social}</strong> {stats.social === 1 ? "Sozialwohnung" : "Sozialwohnungen"}</li>
          {demoMode ? <li><strong>{stats.cities}</strong> Orte</li> : <li><strong>{stats.contacted}</strong> kontaktiert</li>}
        </ul>}
        {offers.length > 0 && <SearchControls draft={draft} setDraft={setDraft} sort={sort} setSort={setSort} cities={cities} active={countFilters(filters)}
          onSearch={() => search.apply()} onReset={search.reset} count={visible.length} total={offers.length} lake={Boolean(lake.owner)} />}
        <ActiveFilters filters={filters} onRemove={search.remove} />
        {saved.error && <p className="error" role="alert">{saved.error}</p>}
        <section className="content-grid"><div className="listings">{visible.slice(0, shown).map(listing => <ListingCard key={listing.id} listing={listing} match={matches.get(listing.id) ?? null} saved={saved} onOpenSaved={() => go("/saved")} />)}
          {visible.length > shown && <button className="secondary show-more" type="button" onClick={() => setShown(value => value + PAGE)}>{Math.min(PAGE, visible.length - shown)} weitere anzeigen (noch {visible.length - shown})</button>}
          {(status === "loading" || status === "live" && lake.loading) && <p role="status">Wohnungsangebote werden geladen…</p>}
          {visible.length === 0 && (status === "demo" || status === "live" && !lake.loading && !lake.busy) && <section className="empty-offers"><h2>{offers.length ? "Keine passenden Angebote" : "Noch keine Wohnungsangebote"}</h2><p>{offers.length ? "Passe deine Filter an oder setze sie zurück, um mehr Angebote zu sehen." : "Hier erscheinen einzelne Wohnungen mit Mietpreis, Zimmerzahl und Fläche. Gespeicherte Suchseiten findest du unter Quellen."}</p>{offers.length > 0 && <button className="secondary" type="button" onClick={search.reset}>Alle Filter zurücksetzen</button>}</section>}
        </div>{offers.length > 0 && <LocationRanking listings={visible} matches={matches} />}</section>
      </>}
      {route === "profiles" && <ProfilesSection key={token || "guest"} token={token} />}
      {route === "sources" && <SourcesSection token={token} collection={sources} links={sourceLinks} status={status} onRetry={() => setReload(value => value + 1)} onLogin={() => go("/login")} />}
      {route === "saved" && <SavedSection key={token || "guest"} token={token} saved={saved} onBrowse={() => go("/apartments")} />}
      {route === "information" && <InformationSection />}
    </section>
  </main>;
}

createRoot(document.getElementById("root")!).render(<App />);
