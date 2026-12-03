// Automated tests for the fee calculation in fees.js.
// Run from the project folder with:  node --test

const test = require("node:test");
const assert = require("node:assert/strict");
const { rooms, hoursBeforeCheckIn, calculateFee } = require("../fees.js");

// Helper: the fee for one room, if you cancel at a given Cebu time.
function feeFor(roomName, cancelAt) {
  const room = rooms.find(r => r.name === roomName);
  return calculateFee(room, hoursBeforeCheckIn(cancelAt)).fee;
}

test("Harbor View: more than 48 hours before check-in is free", () => {
  assert.equal(feeFor("Harbor View Flexible", "2027-03-10T10:00"), 0);
});

test("Harbor View: exactly 48 hours before check-in is still free", () => {
  assert.equal(feeFor("Harbor View Flexible", "2027-03-13T14:00"), 0);
});

test("Harbor View: 1 minute after the free deadline costs one night", () => {
  assert.equal(feeFor("Harbor View Flexible", "2027-03-13T14:01"), 4000);
});

test("Island Saver: 124 hours before check-in costs 50%", () => {
  assert.equal(feeFor("Island Saver", "2027-03-10T10:00"), 3200);
});