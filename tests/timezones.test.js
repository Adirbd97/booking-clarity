// Tests for timezones.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { COUNTRY_TIME_ZONES, hotelTimeZone, offsetMinutes, zonedTimeToUtc, utcToZonedInput } = require("../timezones.js");

const at = iso => Date.parse(iso);

test("every time zone in the table is a real time zone the computer knows", () => {
  for (const [country, zone] of Object.entries(COUNTRY_TIME_ZONES)) {
    if (zone === null) continue;
    assert.doesNotThrow(() => new Intl.DateTimeFormat("en", { timeZone: zone }), country + " " + zone);
  }
});

test("the table covers every country the website offers", () => {
  // Same list as COUNTRY_CODES in app.js.
  const fs = require("node:fs");
  const app = fs.readFileSync(require("node:path").join(__dirname, "..", "app.js"), "utf8");
  const codes = /COUNTRY_CODES = \(([\s\S]*?)\)\.split/.exec(app)[1].match(/[A-Z]{2}/g);
  const missing = codes.filter(code => !(code in COUNTRY_TIME_ZONES));
  assert.deepEqual(missing, []);
});

test("single-zone countries give their zone; multi-zone countries give null", () => {
  assert.equal(hotelTimeZone("TH"), "Asia/Bangkok");
  assert.equal(hotelTimeZone("PH"), "Asia/Manila");
  assert.equal(hotelTimeZone("IL"), "Asia/Jerusalem");
  assert.equal(hotelTimeZone("US"), null);
  assert.equal(hotelTimeZone("AU"), null);
  assert.equal(hotelTimeZone("ZZ"), null);
  assert.equal(hotelTimeZone(undefined), null);
});

test("offsets, including half-hour zones and daylight saving time", () => {
  assert.equal(offsetMinutes("Asia/Manila", at("2027-01-22T01:59:00Z")), 480);
  assert.equal(offsetMinutes("Asia/Kolkata", at("2027-01-22T01:59:00Z")), 330);
  assert.equal(offsetMinutes("Asia/Kathmandu", at("2027-01-22T01:59:00Z")), 345);
  assert.equal(offsetMinutes("Europe/London", at("2027-01-15T12:00:00Z")), 0);
  assert.equal(offsetMinutes("Europe/London", at("2027-07-15T12:00:00Z")), 60);
});

test("a hotel wall-clock time becomes the right UTC moment", () => {
  assert.equal(zonedTimeToUtc("2027-01-22T09:59", "Asia/Manila"), at("2027-01-22T01:59:00Z"));
  assert.equal(zonedTimeToUtc("2027-01-22T07:29", "Asia/Kolkata"), at("2027-01-22T01:59:00Z"));
  assert.equal(zonedTimeToUtc("2027-01-01T00:30", "Asia/Bangkok"), at("2026-12-31T17:30:00Z"));
});

test("works on both sides of a daylight saving change (London, 28 March 2027)", () => {
  assert.equal(zonedTimeToUtc("2027-03-28T00:30", "Europe/London"), at("2027-03-28T00:30:00Z"));
  assert.equal(zonedTimeToUtc("2027-03-28T03:30", "Europe/London"), at("2027-03-28T02:30:00Z"));
  // 01:30 does not exist that night (clocks jump from 01:00 to 02:00): moved forward by the gap.
  assert.equal(zonedTimeToUtc("2027-03-28T01:30", "Europe/London"), at("2027-03-28T01:30:00Z"));
});

test("invalid input gives null", () => {
  assert.equal(zonedTimeToUtc("22/01/2027 09:59", "Asia/Manila"), null);
  assert.equal(zonedTimeToUtc("", "Asia/Manila"), null);
});

test("UTC moment back to the hotel's wall clock (round trip)", () => {
  assert.equal(utcToZonedInput(at("2027-01-22T01:59:00Z"), "Asia/Manila"), "2027-01-22T09:59");
  for (const zone of ["Asia/Manila", "Europe/London", "America/New_York", "Asia/Kathmandu"]) {
    const local = "2027-07-04T18:45";
    assert.equal(utcToZonedInput(zonedTimeToUtc(local, zone), zone), local, zone);
  }
});
