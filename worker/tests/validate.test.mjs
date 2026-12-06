// Tests for worker/src/validate.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateStayDates, validateDestination } from "../src/validate.js";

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

// ---------- Destination ----------

test("valid destination has no error", () => {
  assert.equal(validateDestination("PH", "Cebu City", "PHP"), null);
});
test("city names in other languages and with punctuation are allowed", () => {
  assert.equal(validateDestination("JP", "Tōkyō", "JPY"), null);
  assert.equal(validateDestination("US", "St. John's", "USD"), null);
  assert.equal(validateDestination("IL", "תל אביב", "ILS"), null);
});
test("country code must be two capital letters", () => {
  assert.match(validateDestination("Philippines", "Cebu City", "PHP"), /two-letter country code/);
  assert.match(validateDestination("ph", "Cebu City", "PHP"), /two-letter country code/);
  assert.match(validateDestination(undefined, "Cebu City", "PHP"), /two-letter country code/);
});
test("empty or whitespace-only city is rejected", () => {
  assert.match(validateDestination("PH", "   ", "PHP"), /provide a city name/);
  assert.match(validateDestination("PH", null, "PHP"), /provide a city name/);
});
test("city with code-like characters is rejected", () => {
  assert.match(validateDestination("PH", "<script>", "PHP"), /cityName can contain only/);
  assert.match(validateDestination("PH", "Cebu&limit=500", "PHP"), /cityName can contain only/);
});
test("city longer than 60 characters is rejected", () => {
  assert.match(validateDestination("PH", "a".repeat(61), "PHP"), /max 60 characters/);
});
test("unsupported currency is rejected", () => {
  assert.match(validateDestination("PH", "Cebu City", "BTC"), /currency must be one of/);
  assert.match(validateDestination("PH", "Cebu City", undefined), /currency must be one of/);
});
