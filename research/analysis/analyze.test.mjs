// Tests for research/analysis/analyze.mjs (made-up numbers, chosen so the answers are easy to check by hand).
import { test } from "node:test";
import assert from "node:assert/strict";
import { median, quartiles, leadHours, pairRows, pairsToCheck, citySummary, toCsv, chartSvg, findings } from "./analyze.mjs";

const offer = (price, refundable, freeUntil = null) => ({ room: "Room", price, currency: "USD", refundable, freeCancellationUntil: freeUntil, fees: [] });

const snapshot = {
  collectedAt: "2027-01-01T10:00:00Z", checkin: "2027-02-10", checkout: "2027-02-12", currency: "USD",
  cities: [
    { countryCode: "TH", cityName: "Bangkok", status: "ok", hotels: [
      { name: "A", comparisons: [
        { board: "Room Only", cheapestRefundable: offer(110, true, "2027-02-09T07:00:00Z"), cheapestNonRefundable: offer(100, false) },
        { board: "Breakfast Included", cheapestRefundable: offer(120, true), cheapestNonRefundable: null }
      ] },
      { name: "B", comparisons: [
        { board: "Room Only", cheapestRefundable: offer(95, true), cheapestNonRefundable: offer(100, false) }
      ] }
    ] },
    { countryCode: "US", cityName: "New York", status: "ok", hotels: [
      { name: "C", comparisons: [{ board: "Room Only", cheapestRefundable: offer(130, true, "2027-02-08T00:00:00Z"), cheapestNonRefundable: offer(100, false) }] }
    ] },
    { countryCode: "SG", cityName: "Singapore", status: "error", error: "LiteAPI returned status 500", hotels: [] }
  ]
};

test("median of odd and even lists, ignoring missing values", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([null, 5, undefined]), 5);
  assert.equal(median([]), null);
});

test("hours before a 14:00 check-in, in the hotel's time zone", () => {
  // Bangkok is UTC+7: 14:00 on 10 Feb = 07:00 UTC. Free until 07:00 UTC on 9 Feb -> 24 hours.
  assert.equal(leadHours("2027-02-09T07:00:00Z", "2027-02-10", "TH"), 24);
  assert.equal(leadHours(null, "2027-02-10", "TH"), null);
  assert.equal(leadHours("2027-02-08T00:00:00Z", "2027-02-10", "US"), null, "several time zones: unknown");
});

test("only board types with both offer types become pairs", () => {
  const rows = pairRows(snapshot);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map(r => r.differencePct), [10, -5, 30]);
  assert.equal(rows[0].leadHours, 24);
});

test("city summary: medians, share where flexible is cheaper, missing cities", () => {
  const summary = citySummary(snapshot, pairRows(snapshot));
  const [bangkok, newYork, singapore] = summary;
  assert.equal(bangkok.pairs, 2);
  assert.equal(bangkok.boards, 3);
  assert.equal(bangkok.medianDifferencePct, 2.5);
  assert.equal(bangkok.flexibleCheaperShare, 0.5);
  assert.equal(newYork.medianLeadHours, null);
  assert.equal(singapore.pairs, 0);
  assert.equal(singapore.medianDifferencePct, null);
});

test("CSV escapes commas and quotes", () => {
  const csv = toCsv([{ hotel: 'Hotel "Sea", Cebu', cityName: "Cebu City" }]);
  assert.match(csv, /"Hotel ""Sea"", Cebu"/);
});

test("chart escapes names and labels every bar", () => {
  const evil = { ...snapshot, cities: [{ ...snapshot.cities[0], cityName: "<b>Bangkok</b>" }] };
  const summary = citySummary(evil, pairRows(evil));
  const svg = chartSvg(summary, { ...evil, nights: 2 });
  assert.doesNotMatch(svg, /<b>/);
  assert.match(svg, /\+2\.5%/);
});

test("findings are computed from the data", () => {
  const rows = pairRows(snapshot);
  const text = findings(citySummary(snapshot, rows), rows, { minPairs: 1 }).join("\n");
  assert.match(text, /all 3 comparable pairs in 2 cities/);
  assert.match(text, /In 1 of 3 pairs \(33%\)/);
  assert.match(text, /most expensive in New York/);
  assert.match(text, /No comparable pairs for: Singapore \(error\)/);
});

test("quartiles match Python's statistics.quantiles (exclusive method)", () => {
  assert.deepEqual(quartiles([1, 2, 3, 4, 5, 6, 7, 8]), [2.25, 4.5, 6.75]);
  assert.deepEqual(quartiles([10, 20, 30]), [10, 20, 30]);
  assert.equal(quartiles([5]), null);
});

test("cities with too few pairs are not called the most or least expensive", () => {
  const rows = pairRows(snapshot);
  const text = findings(citySummary(snapshot, rows), rows).join("\n"); // default: at least 5 pairs
  assert.doesNotMatch(text, /most expensive/);
  assert.match(text, /Too few pairs to judge \(under 5\): Bangkok \(2\), New York \(1\)/);
});

test("the website's 5% rule is counted, and very different pairs are flagged", () => {
  const rows = pairRows(snapshot); // +10%, -5%, +30%
  const text = findings(citySummary(snapshot, rows), rows).join("\n");
  assert.match(text, /recommended in 1 of 3 pairs/);
  assert.deepEqual(pairsToCheck([{ differencePct: 50 }, { differencePct: 50.1 }, { differencePct: -80 }]).length, 2);
});

test("chart: value labels never overlap the city names, even for the longest bar", () => {
  const summary = [
    { cityName: "Tel Aviv", pairs: 2, medianDifferencePct: -18.1 },
    { cityName: "Seoul", pairs: 3, medianDifferencePct: 17.6 }
  ];
  const svg = chartSvg(summary, { checkin: "2027-01-21", nights: 2, currency: "USD", collectedAt: "2026-12-10T00:00:00Z" });
  const negativeLabelX = Number(/<text x="([\d.]+)"[^>]*text-anchor="end"[^>]*>−18\.1%/.exec(svg)[1]);
  assert.ok(negativeLabelX - 50 > 170, "label starts after the names column");
  assert.match(svg, /fill-opacity="0.4"/, "few pairs are drawn lighter");
});
