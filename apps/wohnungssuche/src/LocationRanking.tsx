import { MapPin } from "lucide-react";
import type { Match } from "./matchScore.ts";
import type { Listing } from "./types.ts";

export default function LocationRanking({ listings, matches }: { listings: Listing[]; matches: Map<Listing["id"], Match | null> }) {
  const groups = new Map<string, { city: string; count: number; best: number | null }>();
  for (const listing of listings) {
    const city = listing.city || "Ort offen";
    const group = groups.get(city) || { city, count: 0, best: null };
    group.count += 1;
    const score = matches.get(listing.id)?.score;
    if (score !== undefined) group.best = Math.max(group.best ?? -1, score);
    groups.set(city, group);
  }
  return <aside className="map-panel"><div className="panel-header"><MapPin size={18} /><strong>Beste Treffer nach Ort</strong></div>
    <div className="timeline">{groups.size === 0 ? <p>Keine Einzelangebote für eine Ortsauswertung vorhanden.</p> : [...groups.values()].sort((a, b) => (b.best ?? -1) - (a.best ?? -1)).map(group =>
      <div key={group.city} className="timeline-row"><span>{group.city}</span><span>{group.count} {group.count === 1 ? "Angebot" : "Angebote"}</span><strong>{group.best === null ? "–" : `${group.best}/100`}</strong></div>)}</div>
  </aside>;
}
