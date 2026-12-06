// Prints a one-line summary per hotel from a saved LiteAPI rates response.
// Usage (from the project folder):
//   node research/summarize-snapshot.mjs research/spike-response.json

import fs from "node:fs";
import { summarizeRates } from "../worker/src/summarize.js";

const file = process.argv[2];
if (!file) {
  console.log("Please give the path of a saved response, for example:");
  console.log("  node research/summarize-snapshot.mjs research/spike-response.json");
  process.exit(1);
}

// PowerShell sometimes adds an invisible character (BOM) at the start of a file; remove it.
const text = fs.readFileSync(file, "utf8").replace(/^﻿/, "");
const summaries = summarizeRates(JSON.parse(text));

console.table(summaries.map(h => ({
  hotel: h.hotelId,
  offers: h.offerCount,
  refundable: h.cheapestRefundable?.price,
  nonRefundable: h.cheapestNonRefundable?.price,
  flexibilityCost: h.flexibilityCost,
  freeUntilUTC: h.cheapestRefundable?.freeCancellationUntil
})));
