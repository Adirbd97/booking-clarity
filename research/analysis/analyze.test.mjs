// Tests for research/analysis/analyze.mjs (made-up numbers, chosen so the answers are easy to check by hand).
import { test } from "node:test";
import assert from "node:assert/strict";
import { median, leadHours, pairRows, citySummary, toCsv, chartSvg, findings } from "./analyze.mjs";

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
  const text = findings(citySummary(snapshot, rows), rows).join("\n");
  assert.match(text, /all 3 comparable pairs in 2 cities/);
  assert.match(text, /In 1 of 3 pairs \(33%\)/);
  assert.match(text, /most expensive in New York/);
  assert.match(text, /No comparable pairs for: Singapore \(error\)/);
});
