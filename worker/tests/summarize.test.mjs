// Tests for worker/src/summarize.js. Sample data uses the real shape and values
// from the LiteAPI sandbox spike (26-28 January 2027, Cebu City).
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { toUtcIso, simplifyRate, summarizeHotel, summarizeRates } from "../src/summarize.js";

// Helper: build one LiteAPI-style rate.
function rate(name, price, tag, policies = [], board = "Room Only") {
  return {
    name,
    boardName: board,
    retailRate: { total: [{ amount: price, currency: "PHP" }] },
    cancellationPolicies: { refundableTag: tag, cancelPolicyInfos: policies }
  };
}
function policy(cancelTime, amount, timezone = "GMT") {
  return { cancelTime, amount, currency: "PHP", type: "amount", timezone };
}

describe("toUtcIso", () => {
  test("converts a GMT time to an exact UTC moment", () => {
    assert.equal(toUtcIso("2027-01-22 01:59:00", "GMT"), "2027-01-22T01:59:00Z");
  });
  test("returns null for a time zone label it does not know, instead of guessing", () => {
    assert.equal(toUtcIso("2027-01-22 01:59:00", "Asia/Manila"), null);
  });
});

describe("simplifyRate", () => {
  test("free cancellation ends at the first charged policy", () => {
    const r = simplifyRate(rate("Superior Room", 12458, "RFN", [
      policy("2027-01-25 10:00:00", 12458),
      policy("2027-01-22 10:00:00", 6139.03)
    ]));
    assert.equal(r.freeCancellationUntil, "2027-01-22T10:00:00Z");
    assert.equal(r.fees.length, 2);
  });
  test("a placeholder policy with amount 0 does not end free cancellation", () => {
    const r = simplifyRate(rate("Standard Room", 7909.46, "RFN", [
      policy("2027-01-10 00:00:00", 0),
      policy("2027-01-22 01:59:00", 7909.46)
    ]));
    assert.equal(r.freeCancellationUntil, "2027-01-22T01:59:00Z");
  });
  test("a non-refundable rate has no free cancellation", () => {
    const r = simplifyRate(rate("Standard Room", 8036.71, "NRFN"));
    assert.equal(r.refundable, false);
    assert.equal(r.freeCancellationUntil, null);
  });
});

describe("summarizeHotel", () => {
  test("Waterfront: the refundable offer is cheaper (negative flexibility cost)", () => {
    const s = summarizeHotel({ hotelId: "lp2eace", roomTypes: [{ rates: [
      rate("Standard Room", 8036.71, "NRFN"),
      rate("Standard Room", 7909.46, "RFN", [policy("2027-01-22 01:59:00", 7909.46)]),
      rate("Superior Room", 8095, "RFN", [policy("2027-01-22 23:00:00", 8095)])
    ] }] });
    assert.equal(s.offerCount, 3);
    assert.equal(s.comparisons.length, 1);
    const roomOnly = s.comparisons[0];
    assert.equal(roomOnly.board, "Room Only");
    assert.equal(roomOnly.cheapestRefundable.price, 7909.46);
    assert.equal(roomOnly.cheapestNonRefundable.price, 8036.71);
    assert.equal(roomOnly.flexibilityCost, -127.25);
  });

  test("Citadines: flexibility costs extra (positive flexibility cost)", () => {
    const s = summarizeHotel({ hotelId: "lp275c2e", roomTypes: [{ rates: [
      rate("Studio Executive", 8566.94, "NRFN"),
      rate("Studio Executive", 10707.53, "RFN", [policy("2027-01-24 02:00:00", 10707.53)])
    ] }] });
    assert.equal(s.comparisons[0].flexibilityCost, 2140.59);
  });

  test("Radisson: breakfast is not counted as the price of flexibility", () => {
    // Without grouping, Room Only RFN (10,935.47) vs Breakfast NRFN (12,269.56)
    // would wrongly say flexibility saves 1,334.09.
    const s = summarizeHotel({ hotelId: "lp58791", roomTypes: [{ rates: [
      rate("Superior Room", 10935.47, "RFN", [policy("2027-01-22 00:00:00", 5389.08)]),
      rate("Superior Room", 12269.56, "NRFN", [], "Breakfast Included"),
      rate("Superior Room", 13248.5, "RFN", [policy("2027-01-22 02:00:00", 13248.5)], "Breakfast Included")
    ] }] });
    const [roomOnly, breakfast] = s.comparisons;
    assert.equal(roomOnly.board, "Room Only");
    assert.equal(roomOnly.cheapestNonRefundable, null);
    assert.equal(roomOnly.flexibilityCost, null);
    assert.equal(breakfast.board, "Breakfast Included");
    assert.equal(breakfast.flexibilityCost, 978.94);
  });

  test("board names that differ only in case or spaces are grouped together", () => {
    const s = summarizeHotel({ hotelId: "x", roomTypes: [{ rates: [
      rate("Deluxe", 9000, "NRFN", [], "Room only "),
      rate("Deluxe", 9500, "RFN", [policy("2027-01-22 00:00:00", 9500)], "Room Only")
    ] }] });
    assert.equal(s.comparisons.length, 1);
    assert.equal(s.comparisons[0].flexibilityCost, 500);
  });

  test("a hotel with only refundable offers has no comparison", () => {
    const s = summarizeHotel({ hotelId: "x", roomTypes: [{ rates: [
      rate("Superior Room", 11013.7, "RFN", [policy("2027-01-22 02:00:00", 11013.7)])
    ] }] });
    assert.equal(s.comparisons[0].cheapestNonRefundable, null);
    assert.equal(s.comparisons[0].flexibilityCost, null);
  });
});

describe("summarizeRates", () => {
  test("an empty or missing data list returns no hotels instead of crashing", () => {
    assert.deepEqual(summarizeRates({}), []);
    assert.deepEqual(summarizeRates({ data: [] }), []);
  });
});
