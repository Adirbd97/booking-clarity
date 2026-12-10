// Collects one snapshot of live (sandbox) rates for every city in cities.json,
// through the public Booking Clarity Worker. No API key is needed here.
//
// Usage:  node research/analysis/collect.mjs
// Output: research/analysis/data/snapshot-YYYY-MM-DD.json
//
// Search settings are the same for every city, so cities can be compared:
// check-in 6 weeks after the collection date, 2 nights, 2 adults, prices in USD.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const WORKER = process.env.WORKER_URL ?? "https://booking-clarity-api.adirbd97.workers.dev";
const CURRENCY = "USD";
const DAYS_AHEAD = 42;
const NIGHTS = 2;
const PAUSE_MS = 1500; // be gentle with the free sandbox: one city at a time

const isoDate = date => date.toISOString().slice(0, 10);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const today = new Date();
const checkin = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + DAYS_AHEAD));
const checkout = new Date(checkin.getTime() + NIGHTS * 86400000);

const cities = JSON.parse(readFileSync(path.join(here, "cities.json"), "utf8"));
const snapshot = {
  collectedAt: new Date().toISOString(),
  source: WORKER + " (LiteAPI sandbox)",
  checkin: isoDate(checkin),
  checkout: isoDate(checkout),
  currency: CURRENCY,
  cities: []
};

for (const city of cities) {
  const params = new URLSearchParams({ ...city, currency: CURRENCY, checkin: snapshot.checkin, checkout: snapshot.checkout });
  let entry;
  try {
    const response = await fetch(WORKER + "/rates?" + params);
    const body = await response.json();
    entry = response.ok
      ? { ...city, status: "ok", hotels: body.hotels }
      : { ...city, status: "error", error: body.error ?? "status " + response.status, hotels: [] };
  } catch (error) {
    entry = { ...city, status: "error", error: error.message, hotels: [] };
  }
  snapshot.cities.push(entry);
  console.log(city.cityName.padEnd(18), entry.status.padEnd(6), entry.hotels.length + " hotels", entry.error ?? "");
  await sleep(PAUSE_MS);
}

mkdirSync(path.join(here, "data"), { recursive: true });
const file = path.join(here, "data", "snapshot-" + isoDate(today) + ".json");
writeFileSync(file, JSON.stringify(snapshot, null, 2) + "\n");
console.log("Saved " + path.relative(process.cwd(), file));
