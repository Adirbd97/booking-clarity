// Tests for guest count, hotel name search and hotel ID checks (worker/src/validate.js)
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateAdults, validateHotelName, parseHotelIds } from "../src/validate.js";

test("adults: 1 to 8 are allowed, missing means the default", () => {
  for (const value of ["1", "2", "3", "7", "8", 5]) assert.equal(validateAdults(value), null, String(value));
  assert.equal(validateAdults(null), null);
  assert.equal(validateAdults(""), null);
});

test("adults: 0, 9, decimals, negatives and text are rejected (boundaries)", () => {
  for (const value of ["0", "9", "2.5", "-1", "two", "1e1", " 3"]) {
    assert.match(validateAdults(value), /from 1 to 8/, value);
  }
});

test("hotel name: normal names in any language are allowed", () => {
  for (const name of ["Radisson", "Hotel 101", "Ibis Styles (Bangkok)", "D'Hotel & Spa", "מלון דן", "東京ホテル"]) {
    assert.equal(validateHotelName(name), null, name);
  }
});

test("hotel name: too short, too long or code-like is rejected", () => {
  assert.match(validateHotelName("a"), /at least 2/);
  assert.match(validateHotelName("   "), /at least 2/);
  assert.match(validateHotelName(undefined), /at least 2/);
  assert.match(validateHotelName("x".repeat(61)), /max 60/);
  assert.match(validateHotelName("<script>"), /can contain only/);
  assert.match(validateHotelName("Hilton&limit=999"), /can contain only/);
});

test("hotel IDs: one or two different IDs", () => {
  assert.deepEqual(parseHotelIds("lp58791"), { ids: ["lp58791"] });
  assert.deepEqual(parseHotelIds("lp58791, lp2eace"), { ids: ["lp58791", "lp2eace"] });
});

test("hotel IDs: none, three, duplicates or strange characters are rejected", () => {
  assert.match(parseHotelIds("").error, /at least one/);
  assert.match(parseHotelIds(undefined).error, /at least one/);
  assert.match(parseHotelIds("a,b,c").error, /at most 2/);
  assert.match(parseHotelIds("lp1,lp1").error, /two different/);
  assert.match(parseHotelIds("lp1;drop").error, /LiteAPI hotel IDs/);
});
