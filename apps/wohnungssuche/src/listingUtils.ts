import type { Listing, NumericValue } from "./types.ts";

export const isIndividual = (listing: Listing) => listing.listing_kind === "individual_offer";
export const isDemo = (listing: Listing) => Boolean(listing.is_demo || listing.import_method === "demo");
export const scoreOf = (listing: Listing) => isDemo(listing) || !isIndividual(listing) ? null : listing.scores?.[0]?.score ?? null;
export const hasScore = (listing: Listing) => scoreOf(listing) !== null && Number.isFinite(Number(scoreOf(listing))) && Boolean(listing.scores?.[0]?.search_profile_name);

export function euro(value: NumericValue) {
  if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) || Number(value) < 0) return null;
  return new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(Number(value));
}

export function quantity(value: NumericValue, suffix: string, absent: string) {
  const number = Number(value);
  return value === null || value === undefined || value === "" || !Number.isFinite(number) || number <= 0
    ? absent : `${number.toLocaleString("de-DE")} ${suffix}`;
}

export function safeUrl(value: string | null | undefined) {
  if (!value) return "";
  try {
    const url = new URL(value, location.origin);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch { return ""; }
}

export function searchableText(listing: Listing) {
  return [listing.title, listing.city, listing.description, listing.source_name, listing.status,
    listing.social_housing && "sozialwohnung", listing.wbs_required && "wbs",
    listing.private_landlord && "privat private vermietung", listing.balcony && "balkon",
    listing.fitted_kitchen && "einbaukueche ebk", listing.elevator && "aufzug",
    ...(listing.scores?.[0]?.reasons || [])].filter(Boolean).join(" ").toLowerCase();
}
