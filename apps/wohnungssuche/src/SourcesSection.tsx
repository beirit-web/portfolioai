import { Database, ExternalLink, MapPin } from "lucide-react";
import { safeUrl } from "./listingUtils.ts";
import type { Collection, Listing, Source } from "./types.ts";
import ApiStatusBanner, { type ApiStatusBannerProps } from "./ApiStatusBanner.tsx";

interface SourcesSectionProps extends ApiStatusBannerProps {
  token: string;
  collection: Collection<Source>;
  links: Listing[];
}

export default function SourcesSection({ token, collection, links, status, onRetry, onLogin }: SourcesSectionProps) {
  return <section className="content-grid"><div className="listings profile-list">
    <div className="section-heading"><h1>Quellen</h1></div>
    <section className="info-box"><Database size={20} /><div><strong>Suchseiten und Datenquellen</strong><p>Gespeicherte Suchseiten öffnen externe Angebotsübersichten. Sie sind keine einzelnen Wohnungsangebote und werden nicht nach Mietpreis oder Zimmerzahl gefiltert. Automatische Importe sind in dieser Portfolio-Demo nicht aktiviert.</p></div></section>
    {!token ? <section className="empty-offers"><h2>Deine Suchquellen an einem Ort</h2><p>Nach der Anmeldung findest du hier die hinterlegten Suchseiten. Die Beispielwohnungen kannst du ohne Konto ansehen.</p><button className="secondary" type="button" onClick={onLogin}>Anmelden</button></section> : <>
      <ApiStatusBanner status={status} onRetry={onRetry} onLogin={onLogin} />
      <section className="saved-searches" aria-labelledby="saved-searches-heading"><h2 id="saved-searches-heading">Gespeicherte Suchseiten</h2>
        {status === "live" && links.length === 0 && <p>Keine Suchseiten hinterlegt.</p>}
        {links.map(link => {
          const url = safeUrl(link.original_url || link.source_url);
          return <article className="search-source-card" key={link.id}><div><h3>{link.title}</h3><p><MapPin size={15} />{link.city || "Ort offen"} · {link.source_name || "Manuelle Quelle"}</p><p>Manuell hinterlegter Link · Verfügbarkeit nicht geprüft</p></div>
            {url && <a className="secondary" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${link.title} öffnen (neuer Tab)`}>Suchseite öffnen<ExternalLink size={16} /></a>}
          </article>;
        })}
      </section>
      <h2>Weitere Datenquellen</h2>
      {collection.error && <p className="error" role="alert">{collection.error}</p>}
      {collection.loading ? <p role="status">Quellen werden geladen…</p> : !collection.error && collection.entries.length === 0 && <p>Keine weiteren Datenquellen eingerichtet.</p>}
      {collection.entries.map(source => <article key={source.id} className="listing-card profile-card"><h2>{source.name}</h2><p>Typ: {source.source_type}</p><p>Status: {source.is_active ? "Aktiv" : "Inaktiv"}</p>{source.url && <p>URL: {source.url}</p>}</article>)}
    </>}
  </div></section>;
}
