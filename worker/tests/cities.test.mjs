// Tests for worker/src/cities.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { cityNames } from "../src/cities.js";
import { validateCountryCode } from "../src/validate.js";

test("LiteAPI city objects become a sorted list of names", () => {
  const response = { data: [{ city: "Tel Aviv" }, { city: "Eilat" }, { city: "Haifa" }] };
  assert.deepEqual(cityNames(response), ["Eilat", "Haifa", "Tel Aviv"]);
});

test("duplicates are removed, ignoring upper and lower case", () => {
  const response = { data: [{ city: "Haifa" }, { city: "HAIFA" }, { city: "haifa" }] };
  assert.deepEqual(cityNames(response), ["Haifa"]);
});

test("extra spaces are cleaned", () => {
  assert.deepEqual(cityNames({ data: [{ city: "  Tel   Aviv " }] }), ["Tel Aviv"]);
});

test("names that /rates would reject are left out of the list", () => {
  const response = { data: [{ city: "Cebu City" }, { city: "<script>" }, { city: "" }, { city: "Area 51" }, { city: "x".repeat(61) }] };
  assert.deepEqual(cityNames(response), ["Cebu City"]);
});

test("names with accents and apostrophes are kept", () => {
  const response = { data: [{ city: "São Paulo" }, { city: "St. John's" }, { city: "Petah Tikva" }] };
  assert.deepEqual(cityNames(response), ["Petah Tikva", "São Paulo", "St. John's"]);
});

test("other shapes ({ name } objects or plain strings) are accepted", () => {
  assert.deepEqual(cityNames({ data: ["Bangkok", { name: "Chiang Mai" }] }), ["Bangkok", "Chiang Mai"]);
});

test("a missing or broken response gives an empty list, not a crash", () => {
  assert.deepEqual(cityNames(undefined), []);
  assert.deepEqual(cityNames({}), []);
  assert.deepEqual(cityNames({ data: "oops" }), []);
  assert.deepEqual(cityNames({ data: [null, 42, { city: 7 }] }), []);
});

test("country code check used by /cities", () => {
  assert.equal(validateCountryCode("IL"), null);
  assert.match(validateCountryCode("il"), /two-letter/);
  assert.match(validateCountryCode("ISR"), /two-letter/);
  assert.match(validateCountryCode(null), /two-letter/);
});
