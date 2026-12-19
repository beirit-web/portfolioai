import type { Listing, NumericValue, SearchProfile } from "./types.ts";

/** What someone is looking for. Empty wishes do not influence the score. */
export interface Wishes {
  cities: string[];
  maxWarmRent: number | null;
  minRooms: number | null;
  maxRooms: number | null;
  balcony: boolean;
  fittedKitchen: boolean;
  elevator: boolean;
}

/** met is null when the offer does not say. */
export interface MatchReason {
  met: boolean | null;
  text: string;
}

export interface Match {
  score: number;
  reasons: MatchReason[];
}

/** Points per wish; the README and the note below the wishes explain them. */
export const POINTS = { rent: 35, city: 25, rooms: 20, extra: 10 };
/** A rent this far above the budget no longer earns any points. */
const RENT_TOLERANCE = 0.25;

const money = (value: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value);
const decimal = (value: number) => value.toLocaleString("de-DE");

function known(value: NumericValue) {
  const number = Number(value);
  return value === null || value === undefined || value === "" || !Number.isFinite(number) || number <= 0 ? null : number;
}

/** Also matches "Radolfzell am Bodensee" for the wish "Radolfzell". */
function sameCity(city: string, wish: string) {
  const [left, right] = [city, wish].map(name => name.trim().toLowerCase());
  return left === right || left.startsWith(`${right} `) || right.startsWith(`${left} `);
}

/** The compared fields, shared by saved offers and live results. */
type Comparable = Pick<Listing, "city" | "warm_rent" | "rooms" | "balcony" | "fitted_kitchen" | "elevator" | "ground_floor">;

export function matchListing(listing: Comparable, wishes: Wishes | null): Match | null {
  if (!wishes) return null;
  let possible = 0;
  let earned = 0;
  const reasons: MatchReason[] = [];
  // share is the fulfilled part of a wish; missing information earns half of it.
  const rate = (points: number, met: boolean | null, text: string, share = met === null ? 0.5 : Number(met)) => {
    possible += points;
    earned += points * share;
    reasons.push({ met, text });
  };

  if (wishes.cities.length) {
    const city = listing.city?.trim();
    if (!city) rate(POINTS.city, null, "Ort nicht angegeben");
    else {
      const met = wishes.cities.some(wish => sameCity(city, wish));
      rate(POINTS.city, met, met ? `${city} ist ein Wunschort` : `${city} ist kein Wunschort`);
    }
  }

  if (wishes.maxWarmRent !== null) {
    const rent = known(listing.warm_rent);
    const difference = rent === null ? 0 : Math.round(rent - wishes.maxWarmRent);
    if (rent === null) rate(POINTS.rent, null, "Warmmiete nicht angegeben");
    else if (difference > 0) rate(POINTS.rent, false, `${money(difference)} über dem Budget`, Math.max(0, 1 - difference / (wishes.maxWarmRent * RENT_TOLERANCE || 1)));
    else rate(POINTS.rent, true, difference === 0 ? "Genau im Budget" : `${money(-difference)} unter dem Budget`);
  }

  if (wishes.minRooms !== null || wishes.maxRooms !== null) {
    const rooms = known(listing.rooms);
    if (rooms === null) rate(POINTS.rooms, null, "Zimmerzahl nicht angegeben");
    else {
      const missing = Math.max(0, (wishes.minRooms ?? 0) - rooms);
      const extra = Math.max(0, rooms - (wishes.maxRooms ?? Infinity));
      const label = rooms === 1 ? "1 Zimmer" : `${decimal(rooms)} Zimmer`;
      // Every half room off the wish costs half of the points.
      rate(POINTS.rooms, missing + extra === 0, missing ? `Nur ${label}` : extra ? `${label}, mehr als gewünscht` : `${label} passen`, Math.max(0, 1 - missing - extra));
    }
  }

  const extras: [boolean, boolean | null | undefined, string, string, string][] = [
    [wishes.balcony, listing.balcony, "Balkon vorhanden", "Kein Balkon", "Balkon nicht angegeben"],
    [wishes.fittedKitchen, listing.fitted_kitchen, "Einbauküche vorhanden", "Keine Einbauküche", "Einbauküche nicht angegeben"],
    [wishes.elevator, listing.ground_floor || listing.elevator, listing.ground_floor ? "Im Erdgeschoss" : "Aufzug vorhanden", "Weder Aufzug noch Erdgeschoss", "Aufzug nicht angegeben"],
  ];
  for (const [wanted, value, yes, no, unknown] of extras) {
    if (wanted) rate(POINTS.extra, value ?? null, value == null ? unknown : value ? yes : no);
  }

  return possible ? { score: Math.round(earned / possible * 100), reasons } : null;
}

export function profileWishes(profile: SearchProfile): Wishes {
  return {
    cities: (profile.locations || []).map(location => location.name),
    maxWarmRent: known(profile.max_warm_rent),
    minRooms: known(profile.min_rooms),
    maxRooms: known(profile.max_rooms),
    balcony: Boolean(profile.balcony),
    fittedKitchen: Boolean(profile.fitted_kitchen),
    elevator: Boolean(profile.ground_floor_or_elevator),
  };
}

/** Starting point of the demo, so that the first visit already shows scores. */
export const demoWishes: Wishes = {
  cities: ["Konstanz"], maxWarmRent: 1000, minRooms: 2, maxRooms: null,
  balcony: true, fittedKitchen: false, elevator: false,
};

const wishParameters = ["wish_city", "wish_rent", "wish_rooms", "wish_extras"];

function bounded(value: string | null, maximum: number) {
  const number = Number(value);
  return value?.trim() && Number.isFinite(number) && number > 0 && number <= maximum ? number : null;
}

export function readWishes(search: string): Wishes {
  const params = new URLSearchParams(search);
  if (!wishParameters.some(name => params.has(name))) return demoWishes;
  const city = (params.get("wish_city") || "").trim().slice(0, 120);
  const extras = (params.get("wish_extras") || "").split(",");
  return {
    cities: city ? [city] : [],
    maxWarmRent: bounded(params.get("wish_rent"), 100000),
    minRooms: bounded(params.get("wish_rooms"), 20),
    maxRooms: null,
    balcony: extras.includes("balcony"),
    fittedKitchen: extras.includes("kitchen"),
    elevator: extras.includes("elevator"),
  };
}

/** The address keeps changed wishes; the untouched demo keeps a clean address. */
export function wishesUrl(href: string, wishes: Wishes) {
  const url = new URL(href);
  wishParameters.forEach(name => url.searchParams.delete(name));
  if (JSON.stringify(wishes) === JSON.stringify(demoWishes)) return url;
  url.searchParams.set("wish_city", wishes.cities[0] || "");
  if (wishes.maxWarmRent !== null) url.searchParams.set("wish_rent", String(wishes.maxWarmRent));
  if (wishes.minRooms !== null) url.searchParams.set("wish_rooms", String(wishes.minRooms));
  const extras = [wishes.balcony && "balcony", wishes.fittedKitchen && "kitchen", wishes.elevator && "elevator"].filter(Boolean);
  if (extras.length) url.searchParams.set("wish_extras", extras.join(","));
  return url;
}
