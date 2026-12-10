// Tests for worker/src/index.js: the whole Worker, with LiteAPI replaced by a fake.
// No network is used: globalThis.fetch is swapped for a function that records each call.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const env = { LITEAPI_KEY: "test-key" };
const realFetch = globalThis.fetch;
let calls;

// Answers like LiteAPI. `routes` maps a path start (e.g. "/data/cities") to a JSON body or a status number.
function fakeLiteApi(routes) {
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    const path = new URL(url).pathname.replace("/v3.0", "");
    const answer = Object.entries(routes).find(([start]) => path.startsWith(start))?.[1];
    if (answer === undefined) throw new Error("unexpected call " + url);
    if (typeof answer === "number") return new Response("{}", { status: answer });
    if (answer instanceof Response) return answer.clone();
    return Response.json(answer);
  };
}

async function get(path) {
  const response = await worker.fetch(new Request("https://worker.test" + path), env);
  return { status: response.status, headers: response.headers, body: await response.json() };
}

beforeEach(() => { calls = []; });
afterEach(() => { globalThis.fetch = realFetch; });

test("every response allows the website to read it (CORS)", async () => {
  const { headers } = await get("/");
  assert.equal(headers.get("access-control-allow-origin"), "*");
});

test("unknown paths return 404", async () => {
  assert.equal((await get("/nothing")).status, 404);
  assert.equal((await get("/rates/extra")).status, 404);
});

test("/cities returns a clean list and sends the API key to LiteAPI", async () => {
  fakeLiteApi({ "/data/cities": { data: [{ city: "Tel Aviv" }, { city: "Haifa" }] } });
  const { status, body, headers } = await get("/cities?countryCode=IL");
  assert.equal(status, 200);
  assert.deepEqual(body, { countryCode: "IL", cities: ["Haifa", "Tel Aviv"] });
  assert.match(headers.get("cache-control"), /max-age=86400/);
  assert.equal(calls[0].url, "https://api.liteapi.travel/v3.0/data/cities?countryCode=IL");
  assert.equal(calls[0].options.headers["X-API-Key"], "test-key");
});

test("/cities asks LiteAPI only once per country (memory cache)", async () => {
  fakeLiteApi({ "/data/cities": { data: [{ city: "Hanoi" }] } });
  await get("/cities?countryCode=VN");
  await get("/cities?countryCode=VN");
  assert.equal(calls.length, 1);
});

test("/cities rejects a bad country code without calling LiteAPI", async () => {
  fakeLiteApi({});
  const { status, body } = await get("/cities?countryCode=israel");
  assert.equal(status, 400);
  assert.match(body.error, /two-letter/);
  assert.equal(calls.length, 0);
});

test("/cities: a LiteAPI error becomes 502 and is not cached", async () => {
  fakeLiteApi({ "/data/cities": 500 });
  assert.equal((await get("/cities?countryCode=KH")).status, 502);
  fakeLiteApi({ "/data/cities": { data: [{ city: "Siem Reap" }] } });
  assert.deepEqual((await get("/cities?countryCode=KH")).body.cities, ["Siem Reap"]);
});

test("/rates rejects invalid input with 400 before calling LiteAPI", async () => {
  fakeLiteApi({});
  const base = "/rates?countryCode=PH&currency=PHP&checkin=2027-01-26&checkout=2027-01-28";
  assert.equal((await get(base + "&cityName=%3Cscript%3E")).status, 400);
  assert.equal((await get(base.replace("PHP", "BTC") + "&cityName=Cebu")).status, 400);
  assert.equal((await get(base.replace("2027-01-28", "2027-01-26") + "&cityName=Cebu")).status, 400);
  assert.equal(calls.length, 0);
});

test("/rates: unknown city gives an empty hotel list, not an error", async () => {
  fakeLiteApi({ "/data/hotels": { data: [] } });
  const { status, body } = await get("/rates?countryCode=PH&cityName=Atlantis&currency=USD&checkin=2027-01-26&checkout=2027-01-28");
  assert.equal(status, 200);
  assert.deepEqual(body.hotels, []);
});

test("/rates: full flow adds hotel names to the summary", async () => {
  fakeLiteApi({
    "/data/hotels": { data: [{ id: "h1", name: "Harbor Hotel", stars: 4 }] },
    "/hotels/rates": { data: [{ hotelId: "h1", roomTypes: [{ rates: [{
      name: "Deluxe", boardName: "Room Only",
      retailRate: { total: [{ amount: 100, currency: "USD" }] },
      cancellationPolicies: { refundableTag: "NRFN", cancelPolicyInfos: [] }
    }] }] }] }
  });
  const { body } = await get("/rates?countryCode=PH&cityName=Cebu%20City&currency=USD&checkin=2027-01-26&checkout=2027-01-28");
  assert.equal(body.hotels[0].name, "Harbor Hotel");
  assert.equal(body.hotels[0].stars, 4);
  assert.equal(body.hotels[0].comparisons[0].cheapestNonRefundable.price, 100);
  const ratesCall = JSON.parse(calls[1].options.body);
  assert.deepEqual(ratesCall.hotelIds, ["h1"]);
  assert.equal(ratesCall.currency, "USD");
});

test("a missing API key gives a clear 500", async () => {
  const response = await worker.fetch(new Request("https://worker.test/cities?countryCode=TH"), {});
  assert.equal(response.status, 500);
  assert.match((await response.json()).error, /LITEAPI_KEY/);
});

// ---------- Hotel search and chosen hotels ----------

const STAY = "&currency=USD&checkin=2027-01-26&checkout=2027-01-28";
const rate = (price, refundable) => ({
  name: "Deluxe", boardName: "Room Only",
  retailRate: { total: [{ amount: price, currency: "USD" }] },
  cancellationPolicies: { refundableTag: refundable ? "RFN" : "NRFN", cancelPolicyInfos: [] }
});

test("/hotels finds hotels by name and sends the name to LiteAPI", async () => {
  fakeLiteApi({ "/data/hotels": { data: [
    { id: "a", name: "Radisson Blu Cebu", stars: 5, address: "Serging Osmeña Blvd" },
    { id: "b", name: "Seda Ayala Center", stars: 4 }
  ] } });
  const { status, body } = await get("/hotels?countryCode=PH&cityName=Cebu%20City&hotelName=radis");
  assert.equal(status, 200);
  assert.deepEqual(body.hotels, [{ id: "a", name: "Radisson Blu Cebu", stars: 5, address: "Serging Osmeña Blvd" }]);
  assert.match(calls[0].url, /hotelName=radis/);
  assert.match(calls[0].url, /cityName=Cebu%20City/);
});

test("/hotels keeps LiteAPI's results when none contain the exact text (different spelling)", async () => {
  fakeLiteApi({ "/data/hotels": { data: [{ id: "a", name: "Radisson Blu Cebu" }] } });
  const { body } = await get("/hotels?countryCode=PH&cityName=Cebu%20City&hotelName=raddison");
  assert.equal(body.hotels.length, 1);
});

test("/hotels rejects bad input without calling LiteAPI", async () => {
  fakeLiteApi({});
  assert.equal((await get("/hotels?countryCode=PH&cityName=Cebu%20City&hotelName=r")).status, 400);
  assert.equal((await get("/hotels?countryCode=PH&cityName=%3Cb%3E&hotelName=radisson")).status, 400);
  assert.equal((await get("/hotels?countryCode=XX1&cityName=Cebu&hotelName=radisson")).status, 400);
  assert.equal(calls.length, 0);
});

test("/rates with hotelIds: only the chosen hotels, in the chosen order, with the chosen adults", async () => {
  fakeLiteApi({ "/hotels/rates": { data: [
    { hotelId: "b", roomTypes: [{ rates: [rate(90, false)] }] },
    { hotelId: "a", roomTypes: [{ rates: [rate(100, true)] }] }
  ] } });
  const { status, body } = await get("/rates?countryCode=PH&hotelIds=a,b&adults=3" + STAY);
  assert.equal(status, 200);
  assert.deepEqual(body.hotels.map(h => h.hotelId), ["a", "b"]);
  assert.equal(body.adults, 3);
  const sent = JSON.parse(calls[0].options.body);
  assert.deepEqual(sent.hotelIds, ["a", "b"]);
  assert.deepEqual(sent.occupancies, [{ adults: 3 }]);
  assert.equal(calls.length, 1, "no city hotel list is needed");
});

test("/rates with hotelIds: a hotel without offers is still returned, empty", async () => {
  fakeLiteApi({ "/hotels/rates": { data: [{ hotelId: "a", roomTypes: [{ rates: [rate(100, true)] }] }] } });
  const { body } = await get("/rates?countryCode=PH&hotelIds=a,b" + STAY);
  assert.deepEqual(body.hotels[1], { hotelId: "b", offerCount: 0, comparisons: [] });
});

test("/rates: LiteAPI 'no availability' means no offers, not a broken service", async () => {
  fakeLiteApi({ "/hotels/rates": new Response(JSON.stringify({ error: { code: 2001, message: "no availability found" } }), { status: 400 }) });
  const { status, body } = await get("/rates?countryCode=PH&hotelIds=a&adults=8" + STAY);
  assert.equal(status, 200);
  assert.equal(body.hotels[0].offerCount, 0);
});

test("/rates: adults default to 2, and bad values are rejected", async () => {
  fakeLiteApi({ "/hotels/rates": { data: [] } });
  assert.equal((await get("/rates?countryCode=PH&hotelIds=a" + STAY)).body.adults, 2);
  assert.equal((await get("/rates?countryCode=PH&hotelIds=a&adults=9" + STAY)).status, 400);
  assert.equal((await get("/rates?countryCode=PH&hotelIds=a&adults=0" + STAY)).status, 400);
  assert.equal((await get("/rates?countryCode=PH&hotelIds=a,b,c" + STAY)).status, 400);
  assert.equal((await get("/rates?countryCode=PH&hotelIds=" + STAY)).status, 400);
});
