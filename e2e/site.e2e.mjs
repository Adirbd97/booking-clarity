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
// Real (sandbox) offers for three Cebu hotels, saved once. Prices in PHP.
const CEBU = JSON.parse(readFileSync(path.join(root, "e2e/fixtures/rates-cebu.json"), "utf8"));

// What the hotel search knows. Seda has no offers in the rates data.
const HOTELS = [
  { id: "lp58791", name: "Radisson Blu Cebu", stars: 5, address: "Serging Osmeña Blvd" },
  { id: "lp2eace", name: "Waterfront Cebu City Hotel & Casino", stars: 4, address: "Salinas Drive" },
  { id: "lp275c2e", name: "Citadines Cebu City", stars: 4, address: "Archbishop Reyes Ave" },
  { id: "lp999", name: "Seda Ayala Center Cebu", stars: 4, address: "Cebu Business Park" }
];

// A big country: 600 made-up city names, like the thousands of cities LiteAPI lists for the US.
const BIG_LIST = ["North", "South", "East", "West", "New", "Old", "Port", "Lake", "Mount", "Fort"]
  .flatMap(first => Array.from({ length: 60 }, (_, i) => first + " " + "Abcdefghijklmnopqrstuvwxyz"[i % 26] + "ville " + "XYZ"[Math.floor(i / 26)]));

const CITIES = {
  PH: ["Cebu City", "Lapu-Lapu City", "Makati", "Manila"],
  TH: ["Bangkok", "Chiang Mai", "Phuket"],
  US: BIG_LIST
};

// Like the Worker's /rates with hotelIds: the chosen hotels in order, prices only (no names).
// More than 4 adults in one room: no offers, as a real hotel would answer.
function fakeRates(url) {
  const ids = url.searchParams.get("hotelIds").split(",");
  const adults = Number(url.searchParams.get("adults"));
  const hotels = ids.map(id => {
    const found = CEBU.hotels.find(h => h.hotelId === id);
    if (!found || adults > 4) return { hotelId: id, offerCount: 0, comparisons: [] };
    const { name, stars, ...prices } = found;
    return prices;
  });
  return { ...CEBU, countryCode: url.searchParams.get("countryCode"), cityName: url.searchParams.get("cityName"), adults, hotels };
}

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

// Opens the page with a fake Worker. `api` can override how /cities, /hotels and /rates answer.
// The visitor is in Israel (Asia/Jerusalem), so hotel time and visitor time differ.
async function openPage({ api = {}, query = "", context: contextOptions = {} } = {}) {
  const context = await browser.newContext({ timezoneId: "Asia/Jerusalem", locale: "en-GB", ...contextOptions });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const requests = [];
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));

  await page.route(API + "/**", async route => {
    const url = new URL(route.request().url());
    requests.push(url);
    const name = url.pathname.slice(1); // "cities", "hotels" or "rates"
    if (api[name]) return api[name](route, url);
    if (name === "cities") {
      return route.fulfill({ json: { countryCode: url.searchParams.get("countryCode"), cities: CITIES[url.searchParams.get("countryCode")] ?? [] } });
    }
    if (name === "hotels") {
      const wanted = url.searchParams.get("hotelName").toLowerCase();
      return route.fulfill({ json: { hotels: HOTELS.filter(h => h.name.toLowerCase().includes(wanted)) } });
    }
    return route.fulfill({ json: fakeRates(url) });
  });

  await page.goto(PAGE_URL + query);
  const calls = name => requests.filter(u => u.pathname === "/" + name);
  return { page, context, errors, calls };
}

const text = (page, selector) => page.locator(selector).innerText();

// Types part of a hotel name, waits for the suggestions, then picks the full name
// (what choosing it from the suggestion list does).
async function pickHotel(page, slot, typed, fullName) {
  const input = "#hotel" + (slot + 1);
  await page.fill(input, typed);
  await page.locator(input + "-status", { hasText: /found|נמצא/ }).waitFor();
  await page.fill(input, fullName);
  await page.locator(input + "-status", { hasText: /Chosen|נבחר/ }).waitFor();
}

async function compare(page, ...names) {
  await page.locator("#city-status", { hasText: /cities|ערים/ }).waitFor();
  for (const [slot, name] of names.entries()) await pickHotel(page, slot, name.slice(0, 5), name);
  await page.click("#compare");
  await page.locator(".verdict").waitFor();
}

const RADISSON = "Radisson Blu Cebu";
const WATERFRONT = "Waterfront Cebu City Hotel & Casino";
const CITADINES = "Citadines Cebu City";

// ---------- Search one hotel ----------

test("first visit: nothing is searched until a hotel is chosen", async () => {
  const { page, context, calls, errors } = await openPage();
  await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  assert.equal(calls("rates").length, 0);
  assert.equal(await page.inputValue("#city"), "Cebu City");
  assert.equal(await page.inputValue("#adults"), "2");
  assert.deepEqual(errors, []);
  await context.close();
});

test("hotel search: typing part of a name searches the chosen city and offers suggestions", async () => {
  const { page, context, calls } = await openPage();
  await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  await page.fill("#hotel1", "cebu");
  await page.locator("#hotel1-status", { hasText: "4 hotels found" }).waitFor();
  const search = calls("hotels").at(-1);
  assert.equal(search.searchParams.get("countryCode"), "PH");
  assert.equal(search.searchParams.get("cityName"), "Cebu City");
  assert.equal(search.searchParams.get("hotelName"), "cebu");
  const options = await page.locator("#hotel1-options option").evaluateAll(list => list.map(o => o.value));
  assert.deepEqual(options, HOTELS.map(h => h.name));
  await context.close();
});

test("hotel search: waits until the visitor stops typing (one request, not one per letter)", async () => {
  const { page, context, calls } = await openPage();
  await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  await page.locator("#hotel1").pressSequentially("Radisson", { delay: 30 });
  await page.locator("#hotel1-status", { hasText: "1 hotel found" }).waitFor();
  assert.equal(calls("hotels").length, 1);
  await context.close();
});

test("one hotel: prices for that hotel only, with the chosen guests, and a recommendation", async () => {
  const { page, context, calls } = await openPage();
  await page.selectOption("#adults", "3");
  await compare(page, CITADINES);
  const rates = calls("rates").at(-1);
  assert.equal(rates.searchParams.get("hotelIds"), "lp275c2e");
  assert.equal(rates.searchParams.get("adults"), "3");
  assert.equal(await page.locator(".hotel").count(), 1);
  assert.match(await text(page, ".hotel h3"), /Citadines Cebu City/);
  // Citadines: non-refundable 8,569 vs free cancellation 10,710 (25% more) -> non-refundable.
  assert.match(await text(page, ".verdict-pick"), /Citadines Cebu City, Room only, for ₱8,569: the lowest price, but non-refundable/);
  assert.match(await text(page, ".verdict-reasons"), /Free cancellation costs ₱2,141 \(25%\) more/);
  await context.close();
});

test("guests: 1 to 8 adults can be chosen; too many for one room shows 'no offers'", async () => {
  const { page, context } = await openPage();
  const options = await page.locator("#adults option").evaluateAll(list => list.map(o => o.textContent));
  assert.deepEqual(options, ["1 adult", "2 adults", "3 adults", "4 adults", "5 adults", "6 adults", "7 adults", "8 adults"]);
  await page.selectOption("#adults", "7");
  await compare(page, RADISSON);
  assert.match(await text(page, ".hotel"), /No offers for these dates and number of guests/);
  assert.match(await text(page, ".verdict"), /no offers to compare/);
  await context.close();
});

// ---------- Compare two hotels ----------

test("two hotels: side by side, and the recommendation explains the choice", async () => {
  const { page, context, calls } = await openPage({ context: { viewport: { width: 1280, height: 900 } } });
  await compare(page, RADISSON, WATERFRONT);
  assert.equal(calls("rates").at(-1).searchParams.get("hotelIds"), "lp58791,lp2eace");
  const cards = page.locator(".hotel");
  assert.equal(await cards.count(), 2);
  const [a, b] = [await cards.nth(0).boundingBox(), await cards.nth(1).boundingBox()];
  assert.ok(b.x > a.x + a.width - 1 && Math.abs(a.y - b.y) < 2, "cards are side by side");

  // Waterfront room only with free cancellation (8,011) is the lowest price overall.
  assert.match(await text(page, ".verdict-pick"), /Waterfront Cebu City Hotel & Casino, Room only, for ₱8,011: the lowest price here, and it includes free cancellation/);
  const reasons = await text(page, ".verdict-reasons");
  assert.match(reasons, /Free cancellation until/);
  assert.match(reasons, /The lowest price at Waterfront Cebu City Hotel & Casino is ₱2,924 less than at Radisson Blu Cebu/);
  assert.match(await text(page, ".verdict"), /at most 5% more/);
  await context.close();
});

test("two hotels: the recommendation follows the 'What if I cancel?' moment", async () => {
  const { page, context } = await openPage();
  await compare(page, RADISSON, WATERFRONT);
  // Waterfront: free until 22 Jan 01:59 UTC (03:59 in Israel), then half.
  await page.fill("#cancel-at", "2027-01-22T03:58");
  assert.match(await text(page, ".verdict-reasons"), /you would pay ₱0/);
  await page.fill("#cancel-at", "2027-01-22T03:59");
  assert.match(await text(page, ".verdict-reasons"), /you would pay ₱4,006/);
  await context.close();
});

test("two hotels: one without offers is shown, and the other is recommended", async () => {
  const { page, context } = await openPage();
  await compare(page, "Seda Ayala Center Cebu", CITADINES);
  assert.match(await page.locator(".hotel").first().innerText(), /No offers/);
  assert.match(await text(page, ".verdict-pick"), /Citadines Cebu City/);
  assert.match(await text(page, ".verdict-reasons"), /Seda Ayala Center Cebu has no offers/);
  await context.close();
});

// ---------- Form checks ----------

test("form: a hotel is required, and must be picked from the suggestions", async () => {
  const { page, context, calls } = await openPage();
  await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  await page.click("#compare");
  assert.match(await text(page, "#form-error"), /Type a hotel name and pick it from the list/);
  assert.equal(await page.getAttribute("#hotel1", "aria-invalid"), "true");

  await page.fill("#hotel1", "Some Hotel I Made Up");
  await page.click("#compare");
  assert.match(await text(page, "#form-error"), /Pick a hotel from the list of suggestions/);
  assert.equal(calls("rates").length, 0);
  await context.close();
});

test("form: the same hotel twice is stopped", async () => {
  const { page, context, calls } = await openPage();
  await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  await pickHotel(page, 0, "Radis", RADISSON);
  await pickHotel(page, 1, "radis", RADISSON);
  await page.click("#compare");
  assert.match(await text(page, "#form-error"), /two different hotels/);
  assert.equal(calls("rates").length, 0);
  await context.close();
});

test("form: hotel names are matched without caring about upper or lower case", async () => {
  const { page, context } = await openPage();
  await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  await page.fill("#hotel1", "radisson blu");
  await page.locator("#hotel1-status", { hasText: "1 hotel found" }).waitFor();
  await page.fill("#hotel1", "RADISSON BLU CEBU");
  await page.locator("#hotel1-status", { hasText: "Chosen: Radisson Blu Cebu" }).waitFor();
  await context.close();
});

test("form: no matching hotel, and hotel search errors, are explained", async () => {
  const { page, context } = await openPage();
  await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  await page.fill("#hotel1", "Hilton");
  await page.locator("#hotel1-status", { hasText: "No hotels in Cebu City match “Hilton”" }).waitFor();
  await context.close();

  const broken = await openPage({ api: { hotels: route => route.fulfill({ status: 502, json: { error: "LiteAPI returned status 500" } }) } });
  await broken.page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  await broken.page.fill("#hotel1", "Radisson");
  await broken.page.locator("#hotel1-status", { hasText: "Hotel search is not available right now" }).waitFor();
  await broken.context.close();
});

test("form: changing the country clears the city and the hotels", async () => {
  const { page, context } = await openPage();
  await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  await pickHotel(page, 0, "Radis", RADISSON);
  await page.selectOption("#country", "TH");
  assert.equal(await page.inputValue("#city"), "");
  assert.equal(await page.inputValue("#hotel1"), "");
  await page.fill("#hotel1", "Radisson");
  await page.locator("#hotel1-status", { hasText: "Choose a city first" }).waitFor();
  await context.close();
});

test("form: check-out before check-in is stopped with a clear message", async () => {
  const { page, context, calls } = await openPage();
  await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  await pickHotel(page, 0, "Radis", RADISSON);
  await page.fill("#checkin", "2027-03-10");
  await page.fill("#checkout", "2027-03-09");
  await page.click("#compare");
  assert.match(await text(page, "#form-error"), /at least one day after check-in/);
  assert.equal(calls("rates").length, 0);
  await context.close();
});

// ---------- City list ----------

test("city list: loads for the chosen country; a city not in the list is stopped", async () => {
  const { page, context, calls } = await openPage();
  await page.selectOption("#country", "TH");
  await page.locator("#city-status", { hasText: "3 cities" }).waitFor();
  const options = await page.locator("#city-options option").evaluateAll(list => list.map(o => o.value));
  assert.deepEqual(options, CITIES.TH);
  await page.fill("#city", "Atlantis");
  await page.click("#compare");
  assert.match(await text(page, "#form-error"), /“Atlantis” is not in the city list for Thailand/);
  assert.equal(calls("rates").length, 0);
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

test("city list: if it cannot load, a typed city still works for the hotel search", async () => {
  const { page, context, calls } = await openPage({ api: { cities: route => route.fulfill({ status: 502, json: { error: "x" } }) } });
  await page.locator("#city-status", { hasText: "could not be loaded" }).waitFor();
  await page.fill("#city", "Cebu City");
  await pickHotel(page, 0, "Radis", RADISSON);
  assert.equal(calls("hotels").at(-1).searchParams.get("cityName"), "Cebu City");
  await context.close();
});

// ---------- "What if I cancel?" and hotel time ----------

// Radisson, Room Only, free-cancellation offer: free until 22 Jan 00:00 UTC, half until 25 Jan 01:59 UTC, then full.
const radissonFee = page => page.locator(".hotel").first().locator(".fee-line").first();

test("calculator: the fee label changes at each deadline (boundary values)", async () => {
  const { page, context } = await openPage();
  await compare(page, RADISSON);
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

test("hotel time: deadlines in hotel time and visitor time; switching the clock keeps the moment", async () => {
  const { page, context } = await openPage();
  await compare(page, RADISSON);
  const detail = await page.locator(".offer-detail").first().innerText();
  assert.match(detail, /8:00 am hotel time/);   // 22 Jan 00:00 UTC in Cebu (UTC+8)
  assert.match(detail, /2:00 am your time/);    // ...and in Israel (UTC+2)
  await page.fill("#cancel-at", "2027-01-22T02:00");
  const feeBefore = await radissonFee(page).innerText();
  await page.selectOption("#cancel-zone", "hotel");
  assert.equal(await page.inputValue("#cancel-at"), "2027-01-22T08:00");
  assert.equal(await radissonFee(page).innerText(), feeBefore);
  await page.fill("#cancel-at", "2027-01-22T07:59");
  assert.match(await radissonFee(page).innerText(), /Free/);
  await context.close();
});

test("hotel time: a country with several time zones uses the visitor's time only", async () => {
  const { page, context } = await openPage();
  await page.selectOption("#country", "US");
  await page.locator("#city-status", { hasText: "600 cities" }).waitFor();
  await page.fill("#city", "Port Aville X");
  await compare(page, RADISSON);
  assert.equal(await page.isDisabled("#cancel-zone"), true);
  assert.equal(await page.isVisible("#cancel-zone-note"), true);
  assert.doesNotMatch(await page.locator(".offer-detail").first().innerText(), /hotel time/);
  await context.close();
});

// ---------- Errors and safety ----------

test("errors: service down, invalid input, no connection", async () => {
  const answers = [
    [route => route.fulfill({ status: 502, json: { error: "LiteAPI returned status 503" } }), /not available right now/],
    [route => route.fulfill({ status: 400, json: { error: "currency must be one of: USD" } }), /could not be processed: currency must be one of: USD/],
    [route => route.abort("internetdisconnected"), /check your connection/]
  ];
  for (const [rates, expected] of answers) {
    const { page, context } = await openPage({ api: { rates } });
    await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
    await pickHotel(page, 0, "Radis", RADISSON);
    await page.click("#compare");
    await page.locator("#results .message").waitFor();
    assert.match(await text(page, "#results"), expected);
    await context.close();
  }
});

test("safety: HTML in hotel names from the API is shown as text, never run", async () => {
  const evil = '<img src=x onerror="window.hacked=1">Evil Hotel';
  const { page, context } = await openPage({
    api: { hotels: route => route.fulfill({ json: { hotels: [{ id: "lp58791", name: evil, stars: 3, address: "" }] } }) }
  });
  await page.locator("#city-status", { hasText: "4 cities" }).waitFor();
  await pickHotel(page, 0, "Evil", evil);
  await page.click("#compare");
  await page.locator(".verdict").waitFor();
  assert.match(await text(page, ".hotel h3"), /<img src=x/);
  assert.match(await text(page, ".verdict-pick"), /<img src=x/);
  assert.equal(await page.locator("#results img").count(), 0);
  assert.equal(await page.evaluate(() => window.hacked), undefined);
  await context.close();
});

// ---------- Hebrew and right-to-left ----------

test("Hebrew: the switch translates the page, the results and the recommendation", async () => {
  const { page, context } = await openPage();
  await compare(page, RADISSON, WATERFRONT);
  await page.click(".lang-button[data-lang=he]");
  assert.equal(await page.getAttribute("html", "dir"), "rtl");
  assert.equal(await page.getAttribute("html", "lang"), "he");
  assert.equal(await page.getAttribute(".lang-button[data-lang=he]", "aria-pressed"), "true");
  // Every marked text on the page is the Hebrew one.
  const marked = await page.locator("[data-i18n]").evaluateAll(list => list.map(e => [e.dataset.i18n, e.textContent]));
  for (const [key, shown] of marked) assert.equal(shown, STRINGS.he[key], key);
  assert.match(await text(page, ".warning"), /נתוני בדיקה/);
  assert.match(await page.locator(".offer-detail").first().innerText(), /לפי שעון המלון/);
  assert.equal(await page.locator("#country option:checked").innerText(), "הפיליפינים");
  assert.equal(await page.locator("#adults option:checked").innerText(), "2 מבוגרים");
  assert.equal(await page.locator(".board h4").first().innerText(), "לינה בלבד");
  assert.equal(await text(page, "#verdict-title"), "מה הכי משתלם?");
  assert.match(await text(page, ".verdict-pick"), /המחיר הנמוך ביותר כאן, והוא כולל ביטול חינם/);
  assert.match(await text(page, "#hotel1-status"), /נבחר: Radisson Blu Cebu/);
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

test("phone width: no sideways scrolling with two hotels, in English and in Hebrew", async () => {
  for (const query of ["?lang=en", "?lang=he"]) {
    const { page, context } = await openPage({ query, context: { viewport: { width: 360, height: 740 } } });
    await compare(page, RADISSON, WATERFRONT);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.equal(overflow, 0, query);
    await context.close();
  }
});
