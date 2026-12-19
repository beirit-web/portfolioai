import { ExternalLink, Map as MapIcon, MapPin } from "lucide-react";
import { statusLabels } from "./demoData.ts";
import { SaveButton } from "./SavedSection.tsx";
import type { SavedListings } from "./useSavedListings.ts";
import ContactLandlord from "./ContactLandlord.tsx";
import { MatchReasons, MatchScore } from "./MatchResult.tsx";
import type { Match } from "./matchScore.ts";
import { euro, isDemo, isIndividual, isMapLink, quantity, safeUrl } from "./listingUtils.ts";
import type { Listing } from "./types.ts";

const importMethods: Record<string, string> = { imap: "Aus Suchauftrags-E-Mail importiert", rss: "Aus RSS-Feed importiert", manual: "Manuell gespeicherter Link", demo: "Demo-Angebot", somantic: "Gefunden über Somantic" };

export default function ListingCard({ listing, match, saved, onOpenSaved }: { listing: Listing; match: Match | null; saved: SavedListings; onOpenSaved: () => void }) {
  const individual = isIndividual(listing);
  const source = ["search_page", "collection_page"].includes(listing.listing_kind ?? "");
  const url = safeUrl(listing.original_url);
  const method = importMethods[listing.import_method ?? ""] || "Quelle ungeprüft";
  return <article className={individual ? "listing-card" : "listing-card source-card"}>
    <MatchScore match={match} />
    <div className="listing-main">
      <div className="listing-title"><h2>{source ? "Gespeicherte Suchquelle" : listing.title}</h2><span>{statusLabels[listing.status] || listing.status}</span></div>
      {source && <p className="source-note">Diese Verlinkung führt zu einer Angebotsübersicht und nicht zu einem einzelnen Wohnungsangebot.</p>}
      {!individual && !source && <p className="source-note">Dieser Datensatz ist nicht als geprüftes Einzelangebot klassifiziert.</p>}
      <div className="facts"><span><MapPin size={15} />{[listing.zipcode, listing.city, listing.district].filter(Boolean).join(" ") || "Ort offen"}</span>{individual && <>
        <span>{quantity(listing.rooms, "Zi.", "Zimmer nicht angegeben")}</span><span>{quantity(listing.living_area, "m²", "Wohnfläche nicht angegeben")}</span>
        <span>{euro(listing.cold_rent) ? `${euro(listing.cold_rent)} Kaltmiete` : "Kaltmiete nicht angegeben"}</span>
        <span>{euro(listing.warm_rent) ? `${euro(listing.warm_rent)} Warmmiete` : "Warmmiete nicht angegeben"}</span>
      </>}<span>{listing.source_name || "Quelle ungeprüft"}</span></div>
      <div className="badges">{!listing.is_verified && !isDemo(listing) && listing.import_method !== "somantic" && <span>Nicht live geprüft</span>}<span>{method}</span>
        {listing.offer_kind && <span>{listing.offer_kind}</span>}{listing.temporary && <span>Auf Zeit</span>}
        {listing.social_housing && <span>Sozialwohnung</span>}{listing.wbs_required && <span>WBS</span>}{listing.private_landlord && <span>Privat</span>}{listing.balcony && <span>Balkon</span>}{listing.fitted_kitchen && <span>EBK</span>}{listing.elevator && <span>Aufzug</span>}{listing.ground_floor && <span>Erdgeschoss</span>}
      </div>
      <MatchReasons match={match} />
      {url ? <a className="listing-link" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${isMapLink(url) ? `${listing.city || listing.title} auf Karte ansehen` : `${listing.title}: zum Originalangebot`} (neuer Tab)`}>
        {isMapLink(url) ? <MapIcon size={17} aria-hidden="true" /> : <ExternalLink size={17} aria-hidden="true" />}{isMapLink(url) ? "Auf Karte ansehen" : "Zum Originalangebot"}</a>
        : <span className="source-note">Kein sicherer Link zum Angebot vorhanden.</span>}
      {Boolean(listing.also_on?.length) && <p className="small-note">Auch bei {listing.also_on!.map((advert, index) => <span key={advert.url}>{index > 0 && ", "}<a href={safeUrl(advert.url)} target="_blank" rel="noopener noreferrer">{advert.source_name}<span className="visually-hidden"> (neuer Tab)</span></a></span>)}</p>}
      {individual && url && <ContactLandlord listing={listing} url={isDemo(listing) ? undefined : url}><SaveButton title={listing.title} url={url} saved={saved} onOpen={onOpenSaved} /></ContactLandlord>}
    </div>
  </article>;
}
