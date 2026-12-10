// End-to-end tests: open the real page in a real browser (Chromium) and use it like a visitor.
// The Worker is replaced by fake answers (page.route), so the tests need no network,
// always get the same data, and can simulate errors that are hard to cause on purpose.
//
// Run: node --test "e2e/*.e2e.mjs"   (needs the playwright package and Chromium)

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const { STRINGS } = require("../i18n.js");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE_URL = pathToFileURL(path.join(root, "index.html")).href;
const API = "https://booking-clarity-api.adirbd97.workers.dev";
const CEBU = JSON.parse(readFileSync(path.join(root, "e2e/fixtures/rates-cebu.json"), "utf8"));

// A big country: 600 made-up city names, like the thousands of cities LiteAPI lists for the US.
const BIG_LIST = ["North", "South", "East", "West", "New", "Old", "Port", "Lake", "Mount", "Fort"]
  .flatMap(first => Array.from({ length: 60 }, (_, i) => first + " " + "Abcdefghijklmnopqrstuvwxyz"[i % 26] + "ville " + "XYZ"[Math.floor(i / 26)]));

const CITIES = {
  PH: ["Cebu City", "Lapu-Lapu City", "Makati", "Manila"],
  TH: ["Bangkok", "Chiang Mai", "Phuket"],
  US: BIG_LIST
};

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

// Opens the page with a fake Worker. `api` can override how /cities and /rates answer.
// The visitor is in Israel (Asia/Jerusalem), so hotel time and visitor time differ.
async function openPage({ api = {}, query = "", context: contextOptions = {} } = {}) {
  const context = await browser.newContext({ timezoneId: "Asia/Jerusalem", locale: "en-GB", ...contextOptions });
  const page = await context.newPage();
  const requests = [];
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));

  await page.route(API + "/**", async route => {
    const url = new URL(route.request().url());
    requests.push(url);
    const handler = url.pathname === "/cities" ? api.cities : api.rates;
    if (handler) return handler(route, url);
    if (url.pathname === "/cities") {
      return route.fulfill({ json: { countryCode: url.searchParams.get("countryCode"), cities: CITIES[url.searchParams.get("countryCode")] ?? [] } });
    }
    const body = { ...CEBU, countryCode: url.searchParams.get("countryCode"), cityName: url.searchParams.get("cityName") };
    return route.fulfill({ json: body });
  });

  await page.goto(PAGE_URL + query);
  return { page, context, requests, errors, rates: () => requests.filter(u => u.pathname === "/rates") };
}

const text = (page, selector) => page.locator(selector).innerText();

// ---------- Search ----------

test("first visit: searches Cebu City in USD and shows hotel cards", async () => {
  const { page, context, rates, errors } = await openPage();
  await page.locator(".hotel").first().waitFor();
  const first = rates()[0];
  assert.equal(first.searchParams.get("countryCode"), "PH");
  assert.equal(first.searchParams.get("cityName"), "Cebu City");
  assert.equal(first.searchParams.get("currency"), "USD");
  assert.equal(await page.locator(".hotel").count(), CEBU.hotels.length);
  assert.match(await text(page, ".warning"), /not bookable/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("city list: loads for the chosen country and is offered as suggestions", async () => {
  const { page, context } = await openPage();
  await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  assert.equal(await page.locator("#city-options option").count(), 4);

  await page.selectOption("#country", "TH");
  assert.equal(await page.inputValue("#city"), "", "changing country clears the city");
  await page.locator("#city-status", { hasText: "3 cities" }).waitFor();
  const options = await page.locator("#city-options option").evaluateAll(list => list.map(o => o.value));
  assert.deepEqual(options, CITIES.TH);
  await context.close();
});

test("city list: a city that is not in the list is stopped before calling the Worker", async () => {
  const { page, context, rates } = await openPage();
  await page.locator(".hotel").first().waitFor();
  await page.selectOption("#country", "TH");
  await page.locator("#city-status", { hasText: "3 cities" }).waitFor();
  const before = rates().length;

  await page.fill("#city", "Atlantis");
  await page.click("#compare");
  assert.match(await text(page, "#form-error"), /“Atlantis” is not in the city list for Thailand/);
  assert.equal(await page.getAttribute("#city", "aria-invalid"), "true");
  assert.equal(rates().length, before, "no request was sent");

  // Typing fixes the error; any spelling of a listed city is accepted and corrected.
  await page.fill("#city", "  bangkok ");
  assert.equal(await page.isHidden("#form-error"), true);
  await page.click("#compare");
  await page.waitForFunction(() => document.getElementById("city").value === "Bangkok");
  await page.locator(".hotel").first().waitFor();
  assert.equal(rates().at(-1).searchParams.get("cityName"), "Bangkok");
  await context.close();
});

test("city list: a long list shows only the best 100 matches for what was typed", async () => {
  const { page, context } = await openPage();
  await page.selectOption("#country", "US");
  await page.locator("#city-status", { hasText: "600 cities" }).waitFor();
  await page.fill("#city", "port");
  const options = await page.locator("#city-options option").evaluateAll(list => list.map(o => o.value));
  assert.ok(options.length > 0 && options.length <= 100, "got " + options.length);
  assert.ok(options.every(city => city.toLowerCase().includes("port")));
  await context.close();
});

test("city list: if it cannot load, the visitor can still type a city", async () => {
  const { page, context, rates } = await openPage({ api: { cities: route => route.fulfill({ status: 502, json: { error: "LiteAPI returned status 500" } }) } });
  await page.locator("#city-status", { hasText: "could not be loaded" }).waitFor();
  await page.fill("#city", "Somewhere Small");
  await page.click("#compare");
  await page.locator(".hotel").first().waitFor();
  assert.equal(rates().at(-1).searchParams.get("cityName"), "Somewhere Small");
  await context.close();
});

test("dates: check-out before check-in is stopped with a clear message", async () => {
  const { page, context, rates } = await openPage();
  await page.locator(".hotel").first().waitFor();
  const before = rates().length;
  await page.fill("#checkin", "2027-03-10");
  await page.fill("#checkout", "2027-03-09");
  await page.click("#compare");
  assert.match(await text(page, "#form-error"), /at least one day after check-in/);
  assert.equal(rates().length, before);
  await context.close();
});

// ---------- "What if I cancel?" ----------

// Radisson, Room Only, free-cancellation offer: free until 22 Jan 00:00 UTC, half until 25 Jan 01:59 UTC, then full.
const radissonFee = page => page.locator(".hotel").first().locator(".fee-line").first();

test("calculator: the fee label changes at each deadline (boundary values)", async () => {
  const { page, context } = await openPage();
  await page.locator(".hotel").first().waitFor();
  // The visitor is in Israel (UTC+2 in January), so 22 Jan 00:00 UTC is 02:00 local time.
  const cases = [
    ["2027-01-22T01:59", "Free"],         // 1 minute before the first fee
    ["2027-01-22T02:00", "Partial fee"],  // exactly at the first fee
    ["2027-01-25T03:58", "Partial fee"],
    ["2027-01-25T03:59", "Full charge"]   // exactly at the second fee
  ];
  for (const [moment, label] of cases) {
    await page.fill("#cancel-at", moment);
    assert.match(await radissonFee(page).innerText(), new RegExp(label), moment);
  }
  await context.close();
});

test("hotel time: deadlines show hotel time and the visitor's time", async () => {
  const { page, context } = await openPage();
  await page.locator(".hotel").first().waitFor();
  const detail = await page.locator(".offer-detail").first().innerText();
  // 22 Jan 00:00 UTC = 08:00 in Cebu = 02:00 in Israel.
  assert.match(detail, /8:00 am hotel time/);
  assert.match(detail, /2:00 am your time/);
  assert.deepEqual(await page.locator("#cancel-zone option").evaluateAll(l => l.map(o => o.textContent)),
                   ["My time (Asia/Jerusalem)", "Hotel time (Asia/Manila)"]);
  await context.close();
});

test("hotel time: switching the clock keeps the same moment and the same fee", async () => {
  const { page, context } = await openPage();
  await page.locator(".hotel").first().waitFor();
  await page.fill("#cancel-at", "2027-01-22T02:00");
  const feeBefore = await radissonFee(page).innerText();
  await page.selectOption("#cancel-zone", "hotel");
  assert.equal(await page.inputValue("#cancel-at"), "2027-01-22T08:00");
  assert.equal(await radissonFee(page).innerText(), feeBefore);
  // Typed in hotel time: 07:59 in Cebu is one minute before the fee.
  await page.fill("#cancel-at", "2027-01-22T07:59");
  assert.match(await radissonFee(page).innerText(), /Free/);
  await context.close();
});

test("hotel time: a country with several time zones uses the visitor's time only", async () => {
  const { page, context } = await openPage();
  await page.locator(".hotel").first().waitFor();
  await page.selectOption("#country", "US");
  await page.fill("#city", "Port Aville X");
  await page.locator("#city-status", { hasText: "600 cities" }).waitFor();
  await page.click("#compare");
  await page.locator("#cancel-zone-note").waitFor();
  assert.equal(await page.isDisabled("#cancel-zone"), true);
  assert.doesNotMatch(await page.locator(".offer-detail").first().innerText(), /hotel time/);
  await context.close();
});

// ---------- Errors and safety ----------

test("errors: service down, invalid input, no connection, no hotels", async () => {
  const answers = [
    [route => route.fulfill({ status: 502, json: { error: "LiteAPI returned status 503" } }), /not available right now/],
    [route => route.fulfill({ status: 400, json: { error: "currency must be one of: USD" } }), /could not be processed: currency must be one of: USD/],
    [route => route.abort("internetdisconnected"), /check your connection/],
    [route => route.fulfill({ json: { ...CEBU, cityName: "Cebu City", hotels: [] } }), /No hotels found in Cebu City/]
  ];
  for (const [rates, expected] of answers) {
    const { page, context } = await openPage({ api: { rates } });
    await page.locator("#results .message").waitFor();
    assert.match(await text(page, "#results"), expected);
    await context.close();
  }
});

test("safety: HTML in hotel names from the API is shown as text, never run", async () => {
  const evil = structuredClone(CEBU);
  evil.hotels[0].name = '<img src=x onerror="window.hacked=1">Evil Hotel';
  const { page, context } = await openPage({ api: { rates: route => route.fulfill({ json: evil }) } });
  await page.locator(".hotel").first().waitFor();
  assert.match(await page.locator(".hotel h3").first().innerText(), /<img src=x/);
  assert.equal(await page.locator(".hotel img").count(), 0);
  assert.equal(await page.evaluate(() => window.hacked), undefined);
  await context.close();
});

// ---------- Hebrew and right-to-left ----------

test("Hebrew: the switch translates the page and turns it right-to-left", async () => {
  const { page, context } = await openPage();
  await page.locator(".hotel").first().waitFor();
  await page.click(".lang-button[data-lang=he]");
  assert.equal(await page.getAttribute("html", "dir"), "rtl");
  assert.equal(await page.getAttribute("html", "lang"), "he");
  assert.equal(await text(page, "h1"), STRINGS.he["header.tagline"]);
  assert.equal(await page.getAttribute(".lang-button[data-lang=he]", "aria-pressed"), "true");
  // Every marked text on the page is the Hebrew one.
  const marked = await page.locator("[data-i18n]").evaluateAll(list => list.map(e => [e.dataset.i18n, e.textContent]));
  for (const [key, shown] of marked) assert.equal(shown, STRINGS.he[key], key);
  // Results and country names are translated too.
  assert.match(await text(page, ".warning"), /נתוני בדיקה/);
  assert.match(await page.locator(".offer-detail").first().innerText(), /לפי שעון המלון/);
  assert.equal(await page.locator("#country option:checked").innerText(), "הפיליפינים");
  assert.equal(await page.locator(".board h4").first().innerText(), "לינה בלבד"); // "Room Only" from the API
  await context.close();
});

test("Hebrew: the choice is remembered after a reload, and ?lang= in the address wins", async () => {
  const { page, context } = await openPage();
  await page.click(".lang-button[data-lang=he]");
  await page.reload();
  assert.equal(await page.getAttribute("html", "lang"), "he");
  await page.goto(PAGE_URL + "?lang=en");
  assert.equal(await page.getAttribute("html", "lang"), "en");
  await context.close();
});

test("Hebrew: a browser set to Hebrew opens the Hebrew page", async () => {
  const { page, context } = await openPage({ context: { locale: "he-IL" } });
  assert.equal(await page.getAttribute("html", "dir"), "rtl");
  await context.close();
});

test("Hebrew: form errors are translated, including the country name", async () => {
  const { page, context } = await openPage({ query: "?lang=he" });
  await page.locator("#city-status", { hasText: "4" }).waitFor();
  await page.fill("#city", "Atlantis");
  await page.click("#compare");
  assert.match(await text(page, "#form-error"), /לא נמצאת ברשימת הערים של הפיליפינים/);
  await context.close();
});

// ---------- Layout ----------

test("phone width: no sideways scrolling, in English and in Hebrew", async () => {
  for (const query of ["?lang=en", "?lang=he"]) {
    const { page, context } = await openPage({ query, context: { viewport: { width: 360, height: 740 } } });
    await page.locator(".hotel").first().waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.equal(overflow, 0, query);
    await context.close();
  }
});
