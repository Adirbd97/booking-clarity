// Turns LiteAPI's list of cities for one country into a clean, sorted list of names.
// Pure functions only (no network calls), so everything here can be tested with Node.

import { isValidCityName } from "./validate.js";

// LiteAPI answers GET /data/cities?countryCode=IL with { data: [{ city: "Tel Aviv" }, ...] }.
// We also accept { name } objects or plain strings, so a small format change does not break the site.
export function cityNames(response) {
  const items = Array.isArray(response?.data) ? response.data : [];
  const seen = new Map(); // lowercase name -> name as LiteAPI wrote it

  for (const item of items) {
    const raw = typeof item === "string" ? item : (item?.city ?? item?.name);
    if (typeof raw !== "string") continue;
    const name = raw.trim().replace(/\s+/g, " ");
    // Only names that /rates will accept, so every city in the list can really be searched.
    if (!isValidCityName(name)) continue;
    const key = name.toLowerCase();
    if (!seen.has(key)) seen.set(key, name);
  }

  return [...seen.values()].sort((a, b) => a.localeCompare(b, "en"));
}
