import { useState, type Dispatch, type SetStateAction } from "react";
import { ArrowDownUp, Filter, MapPin, RefreshCw, Search, SlidersHorizontal, X } from "lucide-react";
import { euro } from "./listingUtils.ts";
import type { FilterName, Filters, SortOption } from "./types.ts";

export const countFilters = (filters: Filters) => [filters.query, filters.city !== "all", filters.maxColdRent !== "", filters.maxBudget !== "", filters.socialOnly, filters.hideDemo, filters.showOther].filter(Boolean).length;

interface SearchControlsProps {
  draft: Filters;
  setDraft: Dispatch<SetStateAction<Filters>>;
  sort: SortOption;
  setSort: (sort: SortOption) => void;
  cities: string[];
  active: number;
  onSearch: () => void;
  onReset: () => void;
  count: number;
  total: number;
  /** The real lake list has other categories than the demo. */
  lake: boolean;
}

export default function SearchControls({ draft, setDraft, sort, setSort, cities, active, onSearch, onReset, count, total, lake }: SearchControlsProps) {
  // Bookmarked filters start unfolded; afterwards the visitor decides.
  const [open, setOpen] = useState(active > 0);
  const update = <Name extends FilterName>(name: Name, value: Filters[Name]) => setDraft(current => ({ ...current, [name]: value }));
  return <section className="results-tools" aria-label="Filter und Sortierung">
    <div className="results-bar">
      <span className="result-count" role="status" aria-live="polite" aria-atomic="true">{count} von {total} Wohnungsangeboten</span>
      <label className="sort-field"><ArrowDownUp size={18} aria-hidden="true" /><select aria-label="Sortierung" value={sort} onChange={event => setSort(event.target.value as SortOption)}>
        <option value="score">Match-Score</option><option value="newest">Neueste zuerst</option><option value="rent">Niedrigste Warmmiete</option><option value="area">Größte Wohnfläche</option><option value="rooms">Zimmerzahl</option><option value="social">Sozialwohnung zuerst</option>
      </select></label>
      <button className="secondary" type="button" aria-expanded={open} aria-controls="housing-filters" onClick={() => setOpen(value => !value)}><SlidersHorizontal size={18} aria-hidden="true" />{open ? "Filter schließen" : active ? `Filter (${active})` : "Filter"}</button>
    </div>
    <form id="housing-filters" className="controls" hidden={!open} onSubmit={event => { event.preventDefault(); onSearch(); }}>
      <label className="searchbox"><Search size={18} /><input aria-label="Titel, Ort oder Beschreibung suchen" placeholder="Titel, Ort oder Beschreibung suchen" maxLength={200} value={draft.query} onChange={event => update("query", event.target.value)} /></label>
      <label><MapPin size={18} /><select aria-label="Ort" value={draft.city} onChange={event => update("city", event.target.value)}>{cities.map(city => <option key={city} value={city}>{city === "all" ? "Alle Orte" : city}</option>)}</select></label>
      <label><input type="number" min="0" step="any" inputMode="decimal" aria-label="Maximale Kaltmiete" placeholder="Kaltmiete bis" value={draft.maxColdRent} onChange={event => update("maxColdRent", event.target.value)} /></label>
      <label><input type="number" min="0" step="any" inputMode="decimal" aria-label="Maximale Warmmiete" placeholder="Warmmiete bis" value={draft.maxBudget} onChange={event => update("maxBudget", event.target.value)} /></label>
      <button className={draft.socialOnly ? "toggle active" : "toggle"} type="button" aria-pressed={draft.socialOnly} onClick={() => update("socialOnly", !draft.socialOnly)}><Filter size={18} />Sozialwohnung</button>
      {lake ? <button className={draft.showOther ? "toggle active" : "toggle"} type="button" aria-pressed={draft.showOther} onClick={() => update("showOther", !draft.showOther)}><Filter size={18} />Auch WG, Gesuche, Ferien</button>
      : <button className={draft.hideDemo ? "toggle active" : "toggle"} type="button" aria-pressed={draft.hideDemo} onClick={() => update("hideDemo", !draft.hideDemo)}><Filter size={18} />Demo ausblenden</button>}
      <button className="primary search-action" type="submit"><Search size={18} />Suchen</button>
      <button className="secondary search-reset" type="button" onClick={onReset}><RefreshCw size={18} />Zurücksetzen</button>
    </form>
  </section>;
}

export function ActiveFilters({ filters, onRemove }: { filters: Filters; onRemove: (name: FilterName) => void }) {
  const candidates: (false | "" | [FilterName, string])[] = [
    filters.query && ["query", `Suche: ${filters.query}`],
    filters.city !== "all" && ["city", `Ort: ${filters.city}`],
    filters.maxColdRent !== "" && ["maxColdRent", `Kaltmiete bis ${euro(filters.maxColdRent)}`],
    filters.maxBudget !== "" && ["maxBudget", `Warmmiete bis ${euro(filters.maxBudget)}`],
    filters.socialOnly && ["socialOnly", "Nur Sozialwohnungen"],
    filters.hideDemo && ["hideDemo", "Demo ausgeblendet"],
    filters.showOther && ["showOther", "Auch WG, Gesuche und Ferien"],
  ];
  const chips = candidates.filter(chip => Boolean(chip)) as [FilterName, string][];
  if (!chips.length) return null;
  return <section className="active-filters" aria-label="Aktive Filter"><strong>Aktive Filter</strong><div>{chips.map(([key, label]) =>
    <button className="filter-chip" key={key} type="button" aria-label={`${label} entfernen`} onClick={() => onRemove(key)}>{label}<X size={16} aria-hidden="true" /></button>
  )}</div></section>;
}
