// Booking Clarity API: a small server between the website and LiteAPI.
// The LiteAPI key is stored as a secret (env.LITEAPI_KEY) and never sent to the browser.

import { summarizeRates } from "./summarize.js";
import { validateStayDates, validateDestination, validateCountryCode, isValidCityName, validateAdults, validateHotelName, parseHotelIds } from "./validate.js";
import { cityNames } from "./cities.js";

const LITEAPI_BASE = "https://api.liteapi.travel/v3.0";

// Fixed search settings, documented in research/METHODOLOGY.md.
const SEARCH = {
  hotelLimit: 6,          // hotels per city search (used by the research scripts)
  hotelSearchLimit: 20,   // suggestions when searching a hotel by name
  defaultAdults: 2,
  guestNationality: "US"
};

export default {
  async fetch(request, env) {
    const response = await handleRequest(request, env);
    // CORS: lets web pages on other addresses (like our GitHub Pages site) read the response.
    // The responses contain no secrets, so any page may read them.
    response.headers.set("Access-Control-Allow-Origin", "*");
    return response;
  }
};

async function handleRequest(request, env) {
  const url = new URL(request.url);
  const params = url.searchParams;

  if (url.pathname === "/") {
    return Response.json({
      message: "Hello from Booking Clarity",
      time: new Date().toISOString()
    });
  }

  if (url.pathname === "/cities") {
    return getCities(env, params.get("countryCode"));
  }

  if (url.pathname === "/hotels") {
    return searchHotels(env, params.get("countryCode"), params.get("cityName"), params.get("hotelName"));
  }

  if (url.pathname === "/rates") {
    return getRates(env, {
      countryCode: params.get("countryCode"),
      cityName: params.get("cityName"),
      hotelIds: params.get("hotelIds"),
      adults: params.get("adults"),
      currency: params.get("currency"),
      checkin: params.get("checkin"),
      checkout: params.get("checkout")
    });
  }

  return Response.json({ error: "Not found" }, { status: 404 });
}

// Calls LiteAPI. Returns { data } on success, or { error: Response } to send back as-is.
async function callLiteApi(env, path, options = {}) {
  if (!env.LITEAPI_KEY) {
    return { error: Response.json({ error: "Server is missing the LITEAPI_KEY secret" }, { status: 500 }) };
  }

  let response;
  try {
    response = await fetch(LITEAPI_BASE + path, {
      ...options,
      headers: {
        "X-API-Key": env.LITEAPI_KEY,
        "accept": "application/json",
        "content-type": "application/json"
      }
    });
  } catch (error) {
    return { error: Response.json({ error: "Could not reach LiteAPI" }, { status: 502 }) };
  }

  if (!response.ok) {
    // "No availability" (e.g. no room for 7 adults) is a normal answer, not a broken service.
    const text = await response.text().catch(() => "");
    if (/no availability/i.test(text)) return { data: { data: [] } };
    return { error: Response.json({ error: "LiteAPI returned status " + response.status }, { status: 502 }) };
  }
  return { data: await response.json() };
}

// City lists rarely change, so each one is kept for a day:
// - in this Worker's memory (best effort: Cloudflare may restart the Worker at any time);
// - in the visitor's browser, through the Cache-Control header.
const CITY_CACHE_SECONDS = 24 * 60 * 60;
const cityCache = new Map(); // countryCode -> { cities, savedAt }

// GET /cities?countryCode=IL -> { countryCode: "IL", cities: ["Eilat", "Haifa", ...] }
async function getCities(env, countryCode) {
  const inputError = validateCountryCode(countryCode);
  if (inputError) {
    return Response.json({ error: inputError }, { status: 400 });
  }

  const cached = cityCache.get(countryCode);
  let cities;
  if (cached && Date.now() - cached.savedAt < CITY_CACHE_SECONDS * 1000) {
    cities = cached.cities;
  } else {
    const result = await callLiteApi(env, "/data/cities?countryCode=" + countryCode);
    if (result.error) return result.error; // errors are not cached
    cities = cityNames(result.data);
    cityCache.set(countryCode, { cities, savedAt: Date.now() });
  }

  return Response.json({ countryCode, cities }, {
    headers: { "Cache-Control": "public, max-age=" + CITY_CACHE_SECONDS }
  });
}

// For comparing names: accents, upper/lower case and extra spaces do not matter.
function normalizeName(text) {
  return String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");
}

// GET /hotels?countryCode=PH&cityName=Cebu%20City&hotelName=radis
// -> { hotels: [{ id, name, stars, address }] }: hotels in the city whose name contains the text.
async function searchHotels(env, countryCode, cityName, hotelName) {
  const city = (cityName ?? "").trim();
  const inputError = validateCountryCode(countryCode) ||
                     (isValidCityName(city) ? null : "Please provide a valid city name") ||
                     validateHotelName(hotelName);
  if (inputError) {
    return Response.json({ error: inputError }, { status: 400 });
  }

  const query = "?countryCode=" + countryCode +
                "&cityName=" + encodeURIComponent(city) +
                "&hotelName=" + encodeURIComponent(hotelName.trim()) +
                "&limit=" + SEARCH.hotelSearchLimit;
  const result = await callLiteApi(env, "/data/hotels" + query);
  if (result.error) return result.error;

  const found = (result.data.data ?? []).map(hotel => ({
    id: hotel.id, name: hotel.name, stars: hotel.stars ?? null, address: hotel.address ?? ""
  }));
  // Prefer names that really contain the typed text. If none do, LiteAPI may have matched
  // a different spelling ("Raddison"), so its own results are kept.
  const wanted = normalizeName(hotelName);
  const exact = found.filter(hotel => normalizeName(hotel.name).includes(wanted));
  return Response.json({ hotels: exact.length > 0 ? exact : found });
}

// The hotels we compare: the first few hotels LiteAPI lists for the city.
async function fetchHotelList(env, countryCode, cityName) {
  const query = "?countryCode=" + countryCode +
                "&cityName=" + encodeURIComponent(cityName) +
                "&limit=" + SEARCH.hotelLimit;
  const result = await callLiteApi(env, "/data/hotels" + query);
  if (result.error) return result;

  const hotels = (result.data.data ?? []).map(hotel => ({ id: hotel.id, name: hotel.name, stars: hotel.stars }));
  return { hotels };
}

// GET /rates?countryCode=PH&hotelIds=lp1,lp2&adults=3&currency=PHP&checkin=YYYY-MM-DD&checkout=YYYY-MM-DD
//   -> the hotels the visitor chose (1 or 2), in the same order.
// GET /rates?countryCode=PH&cityName=Cebu%20City&currency=PHP&checkin=...&checkout=...
//   -> the first 6 hotels of the city (used by the research scripts).
// One summary per hotel: cheapest refundable vs cheapest non-refundable offer, per board type.
async function getRates(env, search) {
  const cityName = (search.cityName ?? "").trim();
  const byHotel = search.hotelIds !== null && search.hotelIds !== undefined;
  const chosen = byHotel ? parseHotelIds(search.hotelIds) : null;
  const inputError = (byHotel
      ? validateCountryCode(search.countryCode) || chosen.error || validateDestination(search.countryCode, cityName || "x", search.currency)
      : validateDestination(search.countryCode, cityName, search.currency)) ||
    validateAdults(search.adults) ||
    validateStayDates(search.checkin, search.checkout);
  if (inputError) {
    return Response.json({ error: inputError }, { status: 400 });
  }

  const adults = search.adults ? Number(search.adults) : SEARCH.defaultAdults;
  const result = {
    source: "LiteAPI sandbox (test environment, not bookable prices)",
    countryCode: search.countryCode,
    cityName,
    checkin: search.checkin,
    checkout: search.checkout,
    adults,
    currency: search.currency,
    hotels: []
  };

  let hotels; // [{ id, name, stars }]: names are unknown when the visitor chose hotel IDs
  if (byHotel) {
    hotels = chosen.ids.map(id => ({ id }));
  } else {
    const list = await fetchHotelList(env, search.countryCode, cityName);
    if (list.error) return list.error;
    if (list.hotels.length === 0) return Response.json(result); // unknown city: no hotels, not an error
    hotels = list.hotels;
  }

  const rates = await callLiteApi(env, "/hotels/rates", {
    method: "POST",
    body: JSON.stringify({
      hotelIds: hotels.map(hotel => hotel.id),
      checkin: search.checkin,
      checkout: search.checkout,
      occupancies: [{ adults }],
      currency: search.currency,
      guestNationality: SEARCH.guestNationality
    })
  });
  if (rates.error) return rates.error;

  const summaries = summarizeRates(rates.data);
  if (byHotel) {
    // Every chosen hotel is returned, in the order chosen; one without offers gets an empty summary.
    result.hotels = hotels.map(hotel =>
      summaries.find(summary => summary.hotelId === hotel.id) ?? { hotelId: hotel.id, offerCount: 0, comparisons: [] });
  } else {
    // Add each hotel's name and stars to its summary.
    result.hotels = summaries.map(summary => {
      const info = hotels.find(hotel => hotel.id === summary.hotelId) ?? {};
      return { name: info.name, stars: info.stars, ...summary };
    });
  }
  return Response.json(result);
}
