import { useId, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { POINTS, type Wishes } from "./matchScore.ts";
import type { Collection, Id, SearchProfile } from "./types.ts";

const extras: ["balcony" | "fittedKitchen" | "elevator", string][] = [
  ["balcony", "Balkon"], ["fittedKitchen", "Einbauküche"], ["elevator", "Erdgeschoss / Aufzug"],
];

function ScoreNote() {
  return <details className="score-note"><summary>So wird der Match-Score berechnet</summary>
    <p>Warmmiete zählt {POINTS.rent} Punkte, Ort {POINTS.city}, Zimmer {POINTS.rooms} und jede gewünschte Ausstattung {POINTS.extra}. Gezählt wird nur, was du angibst, umgerechnet auf 100. Liegt die Miete knapp über dem Budget, gibt es einen Teil der Punkte. Fehlt eine Angabe, zählt sie halb.</p>
  </details>;
}

export default function WishesPanel({ wishes, onChange, cities }: { wishes: Wishes; onChange: (wishes: Wishes) => void; cities: string[] }) {
  // Keep the typed text, so that clearing the field or a half-typed number is possible.
  const [rent, setRent] = useState(String(wishes.maxWarmRent ?? ""));
  if ((Number(rent) || null) !== wishes.maxWarmRent) setRent(String(wishes.maxWarmRent ?? ""));
  const city = wishes.cities[0] || "";
  const options = city && !cities.includes(city) ? [...cities, city] : cities;
  const rooms = [1, 2, 3, 4];
  if (wishes.minRooms !== null && !rooms.includes(wishes.minRooms)) rooms.push(wishes.minRooms);
  return <section className="wishes" aria-labelledby="wishes-heading">
    <div className="wishes-heading"><SlidersHorizontal size={20} aria-hidden="true" /><div><h2 id="wishes-heading">Was suchst du?</h2>
      <p>Jede Wohnung wird sofort mit deinen Wünschen verglichen.</p></div></div>
    <div className="wishes-fields">
      <label>Wunschort<select value={city} onChange={event => onChange({ ...wishes, cities: event.target.value ? [event.target.value] : [] })}>
        <option value="">Egal</option>{options.map(name => <option key={name} value={name}>{name}</option>)}
      </select></label>
      <label>Budget warm (€)<input type="number" inputMode="numeric" min="1" max="100000" step="10" placeholder="Egal" value={rent}
        onChange={event => {
          const next = Number(event.target.value);
          const valid = Number.isFinite(next) && next > 0 && next <= 100000 ? next : null;
          setRent(valid === null ? "" : event.target.value);
          onChange({ ...wishes, maxWarmRent: valid });
        }} /></label>
      <label>Zimmer<select value={wishes.minRooms ?? ""} onChange={event => onChange({ ...wishes, minRooms: Number(event.target.value) || null })}>
        <option value="">Egal</option>{rooms.map(count => <option key={count} value={count}>ab {count.toLocaleString("de-DE")}</option>)}
      </select></label>
    </div>
    <div className="wishes-extras" role="group" aria-label="Gewünschte Ausstattung">{extras.map(([key, label]) =>
      <label key={key}><input type="checkbox" checked={wishes[key]} onChange={event => onChange({ ...wishes, [key]: event.target.checked })} />{label}</label>)}
    </div>
    <ScoreNote />
  </section>;
}

interface ProfileWishesProps {
  profiles: Collection<SearchProfile>;
  selected: Id | undefined;
  onSelect: (id: string) => void;
  onEdit: () => void;
}

/** Signed-in visitors are matched against one of their saved profiles. */
export function ProfileWishes({ profiles, selected, onSelect, onEdit }: ProfileWishesProps) {
  const id = useId();
  return <section className="wishes" aria-labelledby="wishes-heading">
    <div className="wishes-heading"><SlidersHorizontal size={20} aria-hidden="true" /><div><h2 id="wishes-heading">Match-Score</h2>
      <p>{profiles.loading ? "Suchprofile werden geladen…" : profiles.error ? "Deine Suchprofile konnten nicht geladen werden."
        : profiles.entries.length ? "Jede Wohnung wird mit deinem Suchprofil verglichen." : "Lege ein Suchprofil an, um Wohnungen mit deinen Wünschen zu vergleichen."}</p></div></div>
    {profiles.entries.length > 0 && <div className="wishes-fields"><label htmlFor={id}>Suchprofil<select id={id} value={String(selected ?? "")} onChange={event => onSelect(event.target.value)}>
      {profiles.entries.map(profile => <option key={profile.id} value={String(profile.id)}>{profile.name}</option>)}
    </select></label></div>}
    {!profiles.loading && !profiles.error && profiles.entries.length === 0 && <button className="secondary" type="button" onClick={onEdit}>Suchprofil anlegen</button>}
    <ScoreNote />
  </section>;
}
