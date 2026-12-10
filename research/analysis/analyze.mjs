// Analyzes a snapshot made by collect.mjs: how much does free cancellation cost, city by city?
//
// Usage:  node research/analysis/analyze.mjs [snapshot file]   (default: the newest snapshot)
// Output (in research/analysis/):
//   results.csv               one row per comparable pair (same hotel, same board type)
//   summary.json              one row per city
//   flexibility-by-city.svg   chart
//   REPORT.md                 the report, with numbers filled in from the data
//
// The functions are exported so they can be tested (analyze.test.mjs).

import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { hotelTimeZone, zonedTimeToUtc } = require("../../timezones.js");
const here = path.dirname(fileURLToPath(import.meta.url));

// Assumption, stated in the report: check-in is at 14:00 hotel time (the most common time we saw).
export const CHECKIN_HOUR = "14:00";
// A city needs at least this many pairs before we call it the most or least expensive.
export const MIN_PAIRS = 5;
// Pairs whose prices differ by more than this are listed for a manual check (often two different rooms).
export const CHECK_ABOVE_PCT = 50;
// The website's rule (compare.js): free cancellation is recommended up to 5% more.
const SITE_RULE_PCT = 5;

export function median(values) {
  const sorted = values.filter(v => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// Quartiles (25%, 50%, 75%), "exclusive" method: the same as Python's statistics.quantiles.
export function quartiles(values) {
  const sorted = values.filter(v => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length < 2) return null;
  return [0.25, 0.5, 0.75].map(p => {
    const position = p * (sorted.length + 1) - 1; // 0-based
    const low = Math.min(Math.max(Math.floor(position), 0), sorted.length - 1);
    const high = Math.min(low + 1, sorted.length - 1);
    return sorted[low] + (sorted[high] - sorted[low]) * Math.min(Math.max(position - low, 0), 1);
  });
}

const round = (value, digits = 1) => (value === null ? null : Math.round(value * 10 ** digits) / 10 ** digits);

// Hours between the end of free cancellation and check-in (14:00 hotel time).
// null when the deadline is missing or the hotel's time zone is not known.
export function leadHours(freeUntilIso, checkinDate, countryCode) {
  const zone = hotelTimeZone(countryCode);
  if (!freeUntilIso || !zone) return null;
  const checkinMs = zonedTimeToUtc(checkinDate + "T" + CHECKIN_HOUR, zone);
  return (checkinMs - Date.parse(freeUntilIso)) / 3600000;
}

// One row for every board type that has BOTH a refundable and a non-refundable offer.
export function pairRows(snapshot) {
  const rows = [];
  for (const city of snapshot.cities) {
    for (const hotel of city.hotels ?? []) {
      for (const comparison of hotel.comparisons ?? []) {
        const flexible = comparison.cheapestRefundable;
        const fixed = comparison.cheapestNonRefundable;
        if (!flexible || !fixed) continue;
        const difference = flexible.price - fixed.price;
        rows.push({
          countryCode: city.countryCode,
          cityName: city.cityName,
          hotel: hotel.name ?? hotel.hotelId,
          board: comparison.board,
          currency: flexible.currency,
          refundableRoom: flexible.room,
          nonRefundableRoom: fixed.room,
          refundablePrice: flexible.price,
          nonRefundablePrice: fixed.price,
          difference: round(difference, 2),
          differencePct: round((difference / fixed.price) * 100),
          freeCancellationUntil: flexible.freeCancellationUntil,
          leadHours: round(leadHours(flexible.freeCancellationUntil, snapshot.checkin, city.countryCode))
        });
      }
    }
  }
  return rows;
}

// One row per city: how many hotels and pairs, and the typical price of flexibility.
export function citySummary(snapshot, rows) {
  return snapshot.cities.map(city => {
    const own = rows.filter(r => r.countryCode === city.countryCode && r.cityName === city.cityName);
    const boards = (city.hotels ?? []).reduce((sum, hotel) => sum + (hotel.comparisons?.length ?? 0), 0);
    return {
      countryCode: city.countryCode,
      cityName: city.cityName,
      status: city.status,
      hotels: city.hotels?.length ?? 0,
      boards,
      pairs: own.length,
      medianDifferencePct: round(median(own.map(r => r.differencePct))),
      flexibleCheaperShare: own.length ? round(own.filter(r => r.difference <= 0).length / own.length, 2) : null,
      medianLeadHours: round(median(own.map(r => r.leadHours)))
    };
  });
}

export function toCsv(rows) {
  const columns = ["countryCode", "cityName", "hotel", "board", "currency", "refundableRoom", "nonRefundableRoom", "refundablePrice", "nonRefundablePrice",
                   "difference", "differencePct", "freeCancellationUntil", "leadHours"];
  const cell = value => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  return [columns.join(","), ...rows.map(row => columns.map(c => cell(row[c])).join(","))].join("\n") + "\n";
}

const escapeXml = text => String(text).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const signed = value => (value > 0 ? "+" : value < 0 ? "−" : "") + Math.abs(value).toFixed(1) + "%";

// Horizontal bars around a zero line: right (orange) = free cancellation costs more,
// left (green) = free cancellation is cheaper. Every bar is labeled, so color is never the only cue.
export function chartSvg(summary, meta) {
  const COLORS = { more: "#c2560c", cheaper: "#1a8a50", text: "#1f2933", muted: "#5b6776", axis: "#9aa5b1" };
  const cities = [...summary].sort((a, b) => (b.medianDifferencePct ?? -Infinity) - (a.medianDifferencePct ?? -Infinity));
  // Room on both sides of the bars for the value labels ("−18.1%"), so they never touch the city names.
  const width = 640, labelWidth = 170, plotLeft = labelWidth + 64, plotRight = width - 64;
  const top = 78, rowHeight = 28, barHeight = 16;
  const height = top + cities.length * rowHeight + 50;
  const extent = Math.max(5, ...cities.map(c => Math.abs(c.medianDifferencePct ?? 0)));
  const x = value => plotLeft + ((value + extent) / (2 * extent)) * (plotRight - plotLeft);
  const zero = x(0);

  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="system-ui, Segoe UI, Roboto, sans-serif" role="img" aria-labelledby="title">`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
    `<title id="title">Median price difference between free-cancellation and non-refundable rates, by city</title>`,
    `<text x="16" y="26" font-size="16" font-weight="700" fill="${COLORS.text}">Free cancellation vs non-refundable: median price difference</text>`,
    `<rect x="16" y="44" width="12" height="12" rx="2" fill="${COLORS.more}"/>`,
    `<text x="34" y="54" font-size="12" fill="${COLORS.text}">Free cancellation costs more</text>`,
    `<rect x="220" y="44" width="12" height="12" rx="2" fill="${COLORS.cheaper}"/>`,
    `<text x="238" y="54" font-size="12" fill="${COLORS.text}">Free cancellation is cheaper</text>`,
    `<line x1="${zero}" y1="${top - 8}" x2="${zero}" y2="${top + cities.length * rowHeight}" stroke="${COLORS.axis}" stroke-width="1"/>`
  ];

  cities.forEach((city, i) => {
    const y = top + i * rowHeight;
    const middle = y + rowHeight / 2;
    parts.push(`<text x="${labelWidth}" y="${middle + 4}" font-size="12" text-anchor="end" fill="${COLORS.text}">${escapeXml(city.cityName)} <tspan fill="${COLORS.muted}">(${city.pairs})</tspan></text>`);
    const value = city.medianDifferencePct;
    if (value === null) {
      parts.push(`<text x="${zero + 6}" y="${middle + 4}" font-size="12" fill="${COLORS.muted}">no comparable pairs</text>`);
      return;
    }
    const end = x(value);
    const left = Math.min(zero, end), barWidth = Math.max(Math.abs(end - zero), 2);
    const fewPairs = city.pairs < MIN_PAIRS; // drawn lighter: too little data to judge
    parts.push(`<rect x="${left}" y="${middle - barHeight / 2}" width="${barWidth}" height="${barHeight}" rx="3" fill="${value > 0 ? COLORS.more : COLORS.cheaper}"${fewPairs ? ' fill-opacity="0.4"' : ""}><title>${escapeXml(city.cityName)}: ${signed(value)} (median of ${city.pairs} pairs)</title></rect>`);
    const labelX = value >= 0 ? left + barWidth + 6 : left - 6;
    parts.push(`<text x="${labelX}" y="${middle + 4}" font-size="12" font-weight="600" text-anchor="${value >= 0 ? "start" : "end"}" fill="${COLORS.text}">${signed(value)}</text>`);
  });

  const footY = top + cities.length * rowHeight + 22;
  parts.push(`<text x="16" y="${footY}" font-size="11" fill="${COLORS.muted}">(n) = comparable pairs: same hotel and board type. Lighter bars: fewer than ${MIN_PAIRS} pairs, too few to judge.</text>`);
  parts.push(`<text x="16" y="${footY + 16}" font-size="11" fill="${COLORS.muted}">LiteAPI sandbox test data, up to 6 hotels per city. Check-in ${escapeXml(meta.checkin)}, ${meta.nights} nights, 2 adults, ${escapeXml(meta.currency)}. Collected ${escapeXml(meta.collectedAt.slice(0, 10))}.</text>`);
  parts.push("</svg>");
  return parts.join("\n") + "\n";
}

// Pairs that differ so much that they are probably not comparable (e.g. a capsule bed vs a twin room).
export function pairsToCheck(rows) {
  return rows.filter(r => Math.abs(r.differencePct) > CHECK_ABOVE_PCT);
}

// Plain-language findings computed from the data (no hand-written numbers).
export function findings(summary, rows, { minPairs = MIN_PAIRS } = {}) {
  const lines = [];
  const withData = summary.filter(c => c.medianDifferencePct !== null);
  if (rows.length === 0) return ["No comparable pairs were found in this snapshot."];

  const overall = median(rows.map(r => r.differencePct));
  const cheaper = rows.filter(r => r.difference <= 0).length;
  lines.push(`Across all ${rows.length} comparable pairs in ${withData.length} cities, the median free-cancellation rate was ` +
             `${signed(round(overall))} compared with the non-refundable rate for the same hotel and board type.`);
  const spread = quartiles(rows.map(r => r.differencePct));
  if (spread) {
    lines.push(`Half of the pairs were between ${signed(round(spread[0]))} and ${signed(round(spread[2]))} (the middle 50%).`);
  }
  lines.push(`In ${cheaper} of ${rows.length} pairs (${Math.round((cheaper / rows.length) * 100)}%), the free-cancellation rate was ` +
             `the same price or cheaper, so flexibility cost nothing.`);
  const withinRule = rows.filter(r => r.differencePct <= SITE_RULE_PCT).length;
  lines.push(`With the website's rule (free cancellation is worth up to ${SITE_RULE_PCT}% more), flexibility would be recommended ` +
             `in ${withinRule} of ${rows.length} pairs (${Math.round((withinRule / rows.length) * 100)}%).`);

  const reliable = withData.filter(c => c.pairs >= minPairs);
  if (reliable.length >= 2) {
    const sorted = [...reliable].sort((a, b) => b.medianDifferencePct - a.medianDifferencePct);
    const most = sorted[0], least = sorted.at(-1);
    lines.push(`Among cities with at least ${minPairs} pairs, flexibility was most expensive in ${most.cityName} ` +
               `(median ${signed(most.medianDifferencePct)}, ${most.pairs} pairs) and cheapest in ${least.cityName} ` +
               `(median ${signed(least.medianDifferencePct)}, ${least.pairs} pairs).`);
  }
  const few = withData.filter(c => c.pairs < minPairs);
  if (few.length) {
    lines.push(`Too few pairs to judge (under ${minPairs}): ${few.map(c => c.cityName + " (" + c.pairs + ")").join(", ")}.`);
  }

  const lead = median(rows.map(r => r.leadHours));
  if (lead !== null) {
    lines.push(`Free cancellation typically ended about ${Math.round(lead)} hours (${(lead / 24).toFixed(1)} days) before a 14:00 check-in.`);
  }

  const check = pairsToCheck(rows);
  if (check.length) {
    lines.push(`${check.length} pairs differ by more than ${CHECK_ABOVE_PCT}% and are listed below for a manual check.`);
  }

  const missing = summary.filter(c => c.medianDifferencePct === null).map(c => c.cityName + (c.status === "error" ? " (error)" : ""));
  if (missing.length) lines.push(`No comparable pairs for: ${missing.join(", ")}.`);
  return lines;
}

function checkTable(rows) {
  const check = pairsToCheck(rows);
  if (check.length === 0) return "";
  return `### Pairs to check by hand (difference over ${CHECK_ABOVE_PCT}%)

| City | Hotel | Board | Free cancellation | Non-refundable | Difference |
| --- | --- | --- | --- | --- | ---: |
${check.map(r => `| ${r.cityName} | ${r.hotel} | ${r.board} | ${r.refundableRoom}: ${r.refundablePrice} | ${r.nonRefundableRoom}: ${r.nonRefundablePrice} | ${signed(r.differencePct)} |`).join("\n")}

`;
}

export function reportMarkdown(snapshot, summary, rows) {
  const nights = Math.round((Date.parse(snapshot.checkout) - Date.parse(snapshot.checkin)) / 86400000);
  const table = [
    "| City | Hotels | Comparable pairs | Median difference | Flexible same or cheaper | Median hours before check-in |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
    ...summary.map(c => `| ${c.cityName} (${c.countryCode}) | ${c.hotels} | ${c.pairs} | ` +
      `${c.medianDifferencePct === null ? "–" : signed(c.medianDifferencePct)} | ` +
      `${c.flexibleCheaperShare === null ? "–" : Math.round(c.flexibleCheaperShare * 100) + "%"} | ` +
      `${c.medianLeadHours === null ? "–" : Math.round(c.medianLeadHours)} |`)
  ].join("\n");

  return `# The Price of Flexibility: City Comparison

> This file is generated by \`research/analysis/analyze.mjs\` from
> \`${snapshot.file}\`. Do not edit the numbers by hand: run the scripts again.

## Question

For the same hotel and the same board type, how much more (or less) does a rate with
free cancellation cost than a non-refundable rate, and does that differ between cities?

## Method

- **Data:** one snapshot from the LiteAPI sandbox, collected ${snapshot.collectedAt.slice(0, 10)} through the Booking Clarity Worker.
- **Search (identical for every city):** check-in ${snapshot.checkin}, ${nights} nights, 2 adults, 1 room, prices in ${snapshot.currency}.
- **Sample:** the first 6 hotels LiteAPI lists for each city (not a random sample).
- **Unit:** a *comparable pair* = the cheapest free-cancellation offer and the cheapest non-refundable
  offer of one hotel, for the same board type (room only vs room only, and so on).
- **Measure:** difference = (free-cancellation price − non-refundable price) ÷ non-refundable price.
  Positive means flexibility costs extra. The city value is the **median** of its pairs,
  so one unusual hotel does not move it much.
- **Deadline:** hours between the end of free cancellation and check-in, assuming check-in at
  ${CHECKIN_HOUR} hotel time. Countries with several time zones are left out of this measure.

## Results

![Median price difference by city](flexibility-by-city.svg)

${table}

All pairs: [\`results.csv\`](results.csv). City summary: [\`summary.json\`](summary.json).

## Findings

${findings(summary, rows).map(line => "- " + line).join("\n")}

${checkTable(rows)}
For what these numbers mean, see [\`CONCLUSIONS.md\`](CONCLUSIONS.md).

## Limitations

- **Sandbox data, not bookable prices.** Our manual validation (\`research/VALIDATION.md\`) found prices close to
  public booking sites, but cancellation deadlines 10–18 hours later than public pages.
- **Small, non-random sample:** up to 6 hotels per city, the ones LiteAPI lists first.
- **One date and one snapshot.** Prices change by season, day of the week and how far ahead you book.
- **Only the cheapest offer of each type** is compared. A cheaper non-refundable offer may be for a
  slightly different room, even within the same board type.
- **Taxes and resort fees** are not always included in the API price.

## How to update

\`\`\`
node research/analysis/collect.mjs
node research/analysis/analyze.mjs
\`\`\`

Or on GitHub: **Actions → Collect analysis data → Run workflow**.
`;
}

function newestSnapshot() {
  const dir = path.join(here, "data");
  const files = readdirSync(dir).filter(f => /^snapshot-.*\.json$/.test(f)).sort();
  if (files.length === 0) throw new Error("No snapshot found. Run collect.mjs first.");
  return path.join(dir, files.at(-1));
}

function main() {
  const file = process.argv[2] ? path.resolve(process.argv[2]) : newestSnapshot();
  const snapshot = JSON.parse(readFileSync(file, "utf8"));
  snapshot.file = path.relative(path.join(here, "..", ".."), file).split(path.sep).join("/");

  const rows = pairRows(snapshot);
  const summary = citySummary(snapshot, rows);
  const nights = Math.round((Date.parse(snapshot.checkout) - Date.parse(snapshot.checkin)) / 86400000);

  writeFileSync(path.join(here, "results.csv"), toCsv(rows));
  writeFileSync(path.join(here, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
  writeFileSync(path.join(here, "flexibility-by-city.svg"), chartSvg(summary, { ...snapshot, nights }));
  writeFileSync(path.join(here, "REPORT.md"), reportMarkdown(snapshot, summary, rows));

  console.table(summary.map(c => ({ city: c.cityName, hotels: c.hotels, pairs: c.pairs, "median %": c.medianDifferencePct, "lead h": c.medianLeadHours })));
  console.log(findings(summary, rows).join("\n"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
