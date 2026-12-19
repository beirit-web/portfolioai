import type { Listing } from "./types.ts";

export type ContactListing = Pick<Listing, "title" | "city" | "rooms" | "living_area" | "warm_rent" | "cold_rent">;

const amount = (value: unknown) => {
  const number = Number(value);
  return value !== null && value !== "" && Number.isFinite(number) && number > 0 ? number.toLocaleString("de-DE", { maximumFractionDigits: 2 }) : "";
};

/** A polite first message; people complete and send it themselves on the portal. */
export function contactMessage(listing: ContactListing, name: string, people: string) {
  const rent = amount(listing.warm_rent) ? `${amount(listing.warm_rent)} € warm` : amount(listing.cold_rent) ? `${amount(listing.cold_rent)} € kalt` : "";
  const facts = [amount(listing.rooms) && `${amount(listing.rooms)} Zimmer`, amount(listing.living_area) && `${amount(listing.living_area)} m²`, rent].filter(Boolean).join(", ");
  const household = Number(people);
  return [
    "Guten Tag,",
    `ich interessiere mich für Ihre Wohnung „${listing.title.trim()}“${listing.city && !listing.title.includes(listing.city) ? ` in ${listing.city}` : ""}${facts ? ` (${facts})` : ""}.`,
    household === 1 ? "Ich würde allein einziehen." : household > 1 ? `Wir würden mit ${household} Personen einziehen.` : "",
    "Ist die Wohnung noch frei? Über einen Besichtigungstermin würde ich mich sehr freuen. Unterlagen reiche ich gern nach.",
    `Mit freundlichen Grüßen${name.trim() ? `\n${name.trim()}` : ""}`,
  ].filter(Boolean).join("\n\n");
}
