// Automated tests for the fee calculation in fees.js.
// Run from the project folder with:  node --test
//
// Check-in for every test: 15 March 2027, 14:00 Cebu time (UTC+8).
// Method: equivalence partitioning (one test per fee tier)
// plus boundary value analysis (exactly on each deadline, and 1 minute after it).

const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { rooms, hoursBeforeCheckIn, calculateFee } = require("../fees.js");

// Helper: the fee for one room, if you cancel at a given Cebu time.
function feeFor(roomName, cancelAt) {
  const room = rooms.find(r => r.name === roomName);
  return calculateFee(room, hoursBeforeCheckIn(cancelAt)).fee;
}

describe("Harbor View Flexible (free 48h+, then 50%)", () => {
  const ROOM = "Harbor View Flexible";

  // Partitions
  test("well before the deadline (124h) is free", () => {
    assert.equal(feeFor(ROOM, "2027-03-10T10:00"), 0);
  });
  test("inside 48h (12h before) costs 50%", () => {
    assert.equal(feeFor(ROOM, "2027-03-15T02:00"), 4000);
  });
  test("after check-in time is charged the full stay", () => {
    assert.equal(feeFor(ROOM, "2027-03-15T15:00"), 8000);
  });

  // Boundaries
  test("exactly 48h before is still free", () => {
    assert.equal(feeFor(ROOM, "2027-03-13T14:00"), 0);
  });
  test("1 minute after the 48h deadline costs 50%", () => {
    assert.equal(feeFor(ROOM, "2027-03-13T14:01"), 4000);
  });
  test("exactly at check-in time costs 50%", () => {
    assert.equal(feeFor(ROOM, "2027-03-15T14:00"), 4000);
  });
  test("1 minute after check-in time is charged the full stay", () => {
    assert.equal(feeFor(ROOM, "2027-03-15T14:01"), 8000);
  });
});

describe("Island Saver (free 7 days+, 50% from 24h to 7 days, then 100%)", () => {
  const ROOM = "Island Saver";

  // Partitions
  test("more than 7 days before (10 days) is free", () => {
    assert.equal(feeFor(ROOM, "2027-03-05T14:00"), 0);
  });
  test("between 24h and 7 days (124h) costs 50%", () => {
    assert.equal(feeFor(ROOM, "2027-03-10T10:00"), 3200);
  });
  test("inside 24h (12h before) costs 100%", () => {
    assert.equal(feeFor(ROOM, "2027-03-15T02:00"), 6400);
  });

  // Boundaries
  test("exactly 168h (7 days) before is still free", () => {
    assert.equal(feeFor(ROOM, "2027-03-08T14:00"), 0);
  });
  test("1 minute after the 168h deadline costs 50%", () => {
    assert.equal(feeFor(ROOM, "2027-03-08T14:01"), 3200);
  });
  test("exactly 24h before still costs 50%", () => {
    assert.equal(feeFor(ROOM, "2027-03-14T14:00"), 3200);
  });
  test("1 minute after the 24h deadline costs 100%", () => {
    assert.equal(feeFor(ROOM, "2027-03-14T14:01"), 6400);
  });
});

describe("Time zone independence", () => {
  // New York switches to daylight saving time on 14 March 2027,
  // between this cancellation time and check-in. If the code used the
  // computer's local time instead of Cebu time, this would give 47 hours.
  test("48h before check-in is exactly 48 hours, even across a US clock change", () => {
    assert.equal(hoursBeforeCheckIn("2027-03-13T14:00"), 48);
  });
});
