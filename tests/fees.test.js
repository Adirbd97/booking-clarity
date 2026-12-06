// Automated tests for the fee calculation in fees.js.
// Run from the project folder with:  node --test
//
// Test data: real offers from the LiteAPI sandbox (Cebu City, 26-28 January 2027).
// Method: equivalence partitioning (one test per fee step)
// plus boundary value analysis (exactly on each deadline, and 1 minute before it).

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { feeAt, feeLevel } = require("../fees.js");

const at = isoUtc => Date.parse(isoUtc);

// Waterfront Cebu City, Standard Room, Room Only: free, then half, then full price.
const waterfront = {
  price: 8011.2,
  refundable: true,
  fees: [
    { from: "2027-01-22T01:59:00Z", amount: 4005.6 },
    { from: "2027-01-25T01:59:00Z", amount: 8011.2 }
  ]
};

// Citadines Cebu City, non-refundable rate.
const citadinesNonRefundable = { price: 8569.06, refundable: false, fees: [] };

describe("Refundable offer with two fee steps (Waterfront)", () => {
  // Partitions
  test("well before the first deadline is free", () => {
    assert.equal(feeAt(waterfront, at("2027-01-10T00:00:00Z")), 0);
  });
  test("between the two deadlines costs half", () => {
    assert.equal(feeAt(waterfront, at("2027-01-23T12:00:00Z")), 4005.6);
  });
  test("after the second deadline costs the full price", () => {
    assert.equal(feeAt(waterfront, at("2027-01-26T12:00:00Z")), 8011.2);
  });

  // Boundaries
  test("1 minute before the first deadline is still free", () => {
    assert.equal(feeAt(waterfront, at("2027-01-22T01:58:00Z")), 0);
  });
  test("exactly at the first deadline the fee already applies", () => {
    assert.equal(feeAt(waterfront, at("2027-01-22T01:59:00Z")), 4005.6);
  });
  test("1 minute before the second deadline still costs half", () => {
    assert.equal(feeAt(waterfront, at("2027-01-25T01:58:00Z")), 4005.6);
  });
  test("exactly at the second deadline costs the full price", () => {
    assert.equal(feeAt(waterfront, at("2027-01-25T01:59:00Z")), 8011.2);
  });
});

describe("Other offer types", () => {
  test("a non-refundable offer costs the full price at any time", () => {
    assert.equal(feeAt(citadinesNonRefundable, at("2026-12-01T00:00:00Z")), 8569.06);
  });
  test("a refundable offer with no fee steps is always free", () => {
    assert.equal(feeAt({ price: 5000, refundable: true, fees: [] }, at("2027-01-26T00:00:00Z")), 0);
  });
  test("a fee step with an unreadable time returns null instead of guessing", () => {
    const offer = { price: 5000, refundable: true, fees: [{ from: null, amount: 5000 }] };
    assert.equal(feeAt(offer, at("2027-01-01T00:00:00Z")), null);
  });
});

describe("Fee labels", () => {
  test("free, partial, full and unknown", () => {
    assert.equal(feeLevel(waterfront, 0), "free");
    assert.equal(feeLevel(waterfront, 4005.6), "partial");
    assert.equal(feeLevel(waterfront, 8011.2), "full");
    assert.equal(feeLevel(waterfront, null), "unknown");
  });
});

describe("Time zone independence", () => {
  // Deadlines are exact UTC moments, so the result must not depend on the
  // computer's time zone. GitHub Actions runs these tests in four time zones.
  test("a UTC deadline is the same moment in any time zone", () => {
    assert.equal(at("2027-01-22T01:59:00Z"), Date.UTC(2027, 0, 22, 1, 59));
  });
  test("New York's clock change (14 March 2027) does not move a UTC deadline", () => {
    const offer = { price: 100, refundable: true, fees: [{ from: "2027-03-15T06:00:00Z", amount: 100 }] };
    assert.equal(feeAt(offer, at("2027-03-15T05:59:00Z")), 0);
    assert.equal(feeAt(offer, at("2027-03-15T06:00:00Z")), 100);
  });
});
