import assert from "node:assert/strict";
import test from "node:test";
import { demoWishes, matchListing, profileWishes, readWishes, wishesUrl, type Wishes } from "../../../apps/wohnungssuche/src/matchScore.ts";
import { contactMessage } from "../../../apps/wohnungssuche/src/contactMessage.ts";
import type { Listing } from "../../../apps/wohnungssuche/src/types.ts";

const none: Wishes = { cities: [], maxWarmRent: null, minRooms: null, maxRooms: null, balcony: false, fittedKitchen: false, elevator: false };
const listing: Listing = { id: 1, title: "Beispiel", status: "new", city: "Konstanz", rooms: "2.5", warm_rent: "900.00", balcony: true, fitted_kitchen: false, elevator: null };
const score = (wishes: Partial<Wishes>, changes: Partial<Listing> = {}) => matchListing({ ...listing, ...changes }, { ...none, ...wishes })?.score;

test("a score needs at least one wish", () => {
  assert.equal(matchListing(listing, none), null);
  assert.equal(matchListing(listing, null), null);
});

test("rent counts fully in the budget and fades out above it", () => {
  assert.equal(score({ maxWarmRent: 900 }), 100);
  assert.equal(score({ maxWarmRent: 800 }), 50);
  assert.equal(score({ maxWarmRent: 600 }), 0);
  assert.equal(score({ maxWarmRent: 800 }, { warm_rent: null }), 50);
});

test("cities, rooms and equipment explain why they fit or not", () => {
  assert.equal(score({ cities: ["konstanz"] }), 100);
  assert.equal(score({ cities: ["Radolfzell"] }, { city: "Radolfzell am Bodensee" }), 100);
  assert.equal(score({ cities: ["Singen"] }), 0);
  assert.equal(score({ minRooms: 2, maxRooms: 3 }), 100);
  assert.equal(score({ minRooms: 3 }), 50);
  assert.equal(score({ maxRooms: 1 }), 0);
  const match = matchListing(listing, { ...none, balcony: true, fittedKitchen: true, elevator: true });
  assert.equal(match?.score, 50);
  assert.deepEqual(match?.reasons.map(reason => reason.met), [true, false, null]);
});

test("weights combine to one score", () => {
  // 35 (Miete) + 0 (Ort) + 20 (Zimmer) + 10 (Balkon) von 90 Punkten
  assert.equal(score({ maxWarmRent: 1000, cities: ["Singen"], minRooms: 2, balcony: true }), 72);
});

test("profiles and addresses provide the same wishes", () => {
  assert.deepEqual(profileWishes({ id: 1, name: "Test", max_warm_rent: "1000.00", min_rooms: "2.0", balcony: true, locations: [{ id: 1, name: "Konstanz", radius_km: 15 }] }), demoWishes);
  const href = "https://housing.example.test/wohnungssuche/?city=Konstanz";
  assert.equal(wishesUrl(href, demoWishes).href, href);
  for (const wishes of [none, { ...none, cities: ["Überlingen"], maxWarmRent: 850, minRooms: 3, fittedKitchen: true, elevator: true }]) {
    assert.deepEqual(readWishes(wishesUrl(href, wishes).search), wishes);
  }
  assert.deepEqual(readWishes("?wish_rent=-5&wish_rooms=oops"), none);
});

test("the prepared message only contains known facts", () => {
  const full = contactMessage({ title: "Helle Wohnung", city: "Konstanz", rooms: "2.5", living_area: 65, warm_rent: "1000.50", cold_rent: 800 }, " Alex Beispiel ", "2");
  assert.match(full, /„Helle Wohnung“ in Konstanz \(2,5 Zimmer, 65 m², 1\.000,5 € warm\)\./);
  assert.match(full, /mit 2 Personen/);
  assert.ok(full.endsWith("Mit freundlichen Grüßen\nAlex Beispiel"));
  const bare = contactMessage({ title: "Wohnung in Singen", city: "Singen", rooms: null, warm_rent: null }, "", "");
  assert.match(bare, /„Wohnung in Singen“\.\n/);
  assert.doesNotMatch(bare, /undefined|null|NaN|Personen/);
});
