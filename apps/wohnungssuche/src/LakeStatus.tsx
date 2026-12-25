import { RefreshCw } from "lucide-react";
import type { LakeOffers } from "./useLakeOffers.ts";

const moment = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Nur der Eigentümer sieht das: wie alt die Liste ist und wie viele Abfragen noch übrig sind. */
export default function LakeStatus({ lake, showOther }: { lake: LakeOffers; showOther: boolean }) {
  const flats = lake.results.filter(listing => !listing.offer_kind);
  const fresh = flats.filter(listing => listing.status === "new").length;
  const other = lake.results.length - flats.length;
  return <section className="lake-status" aria-labelledby="lake-status-heading">
    <div>
      <h2 id="lake-status-heading">{flats.length ? `${flats.length} Wohnungen am Bodensee` : "Alle Wohnungen am Bodensee"}</h2>
      {!lake.enabled ? <p>Die Wohnungsquelle ist noch nicht eingerichtet.</p> : <>
        <p>{lake.updated_at ? `Stand: ${moment.format(new Date(lake.updated_at))}` : "Die Liste wurde noch nicht abgerufen."}{fresh > 0 && <> · <strong>{fresh} neu</strong></>}</p>
        <p className="small-note">Deutsche Seeseite von Singen bis Lindau. Nur du siehst diese Liste. Noch {lake.remaining} von {lake.monthly_limit} Anfragen in diesem Monat.</p>
        {other > 0 && !showOther && <p className="small-note">{other} WG-Zimmer, Gesuche und Ferienwohnungen sind ausgeblendet. Unter „Filter“ kannst du sie einblenden.</p>}
        {lake.updated_at && !lake.complete && <p className="small-note">Die Liste ist noch nicht vollständig. Beim nächsten Abruf kommen weitere Wohnungen dazu.</p>}
      </>}
      {lake.busy && <p role="status">Wohnungen werden abgerufen. Das kann bis zu einer Minute dauern…</p>}
      {lake.error && <p className="error" role="alert">{lake.error}</p>}
    </div>
    {lake.enabled && <button className="secondary" type="button" disabled={lake.busy || !lake.remaining} onClick={lake.refresh}><RefreshCw size={17} aria-hidden="true" />Jetzt aktualisieren</button>}
  </section>;
}
