// Tests for worker/src/validate.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateStayDates } from "../src/validate.js";

test("valid 2-night stay has no error", () => {
  assert.equal(validateStayDates("2027-01-26", "2027-01-28"), null);
});
test("missing dates are rejected", () => {
  assert.match(validateStayDates(undefined, "2027-01-28"), /provide checkin and checkout/);
});
test("wrong format is rejected", () => {
  assert.match(validateStayDates("26/01/2027", "2027-01-28"), /checkin must be/);
});
test("an impossible date (30 February) is rejected", () => {
  assert.match(validateStayDates("2027-02-27", "2027-02-30"), /checkout must be a real date/);
});
test("checkout on the same day as checkin is rejected", () => {
  assert.match(validateStayDates("2027-01-26", "2027-01-26"), /at least one day/);
});
test("checkout before checkin is rejected", () => {
  assert.match(validateStayDates("2027-01-28", "2027-01-26"), /at least one day/);
});
test("exactly 30 nights is allowed, 31 is rejected", () => {
  assert.equal(validateStayDates("2027-01-01", "2027-01-31"), null);
  assert.match(validateStayDates("2027-01-01", "2027-02-01"), /at most 30 nights/);
});
