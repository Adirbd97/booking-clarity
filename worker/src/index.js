// Booking Clarity API: a small server between the website and LiteAPI.
// The LiteAPI key is stored as a secret (env.LITEAPI_KEY) and never sent to the browser.

import { summarizeRates } from "./summarize.js";
import { validateStayDates } from "./validate.js";

const LITEAPI_BASE = "https://api.liteapi.travel/v3.0";

// Fixed search settings, the same ones documented in research/METHODOLOGY.md.
const SEARCH = {
  countryCode: "PH",
  cityName: "Cebu City",
  hotelLimit: 5,
  adults: 2,
  currency: "PHP",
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

  if (url.pathname === "/") {
    return Response.json({
      message: "Hello from Booking Clarity",
      time: new Date().toISOString()
    });
  }

  if (url.pathname === "/hotels") {
    return getHotels(env);
  }

  if (url.pathname === "/rates") {
    return getRates(env, url.searchParams.get("checkin"), url.searchParams.get("checkout"));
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
    return { error: Response.json({ error: "LiteAPI returned status " + response.status }, { status: 502 }) };
  }
  return { data: await response.json() };
}

// The hotels we compare: the first few hotels LiteAPI lists for Cebu City.
async function fetchHotelList(env) {
  const query = "?countryCode=" + SEARCH.countryCode +
                "&cityName=" + encodeURIComponent(SEARCH.cityName) +
                "&limit=" + SEARCH.hotelLimit;
  const result = await callLiteApi(env, "/data/hotels" + query);
  if (result.error) return result;

  const hotels = result.data.data.map(hotel => ({ id: hotel.id, name: hotel.name, stars: hotel.stars }));
  return { hotels };
}

async function getHotels(env) {
  const result = await fetchHotelList(env);
  if (result.error) return result.error;
  return Response.json({ source: "LiteAPI sandbox", hotels: result.hotels });
}

// GET /rates?checkin=YYYY-MM-DD&checkout=YYYY-MM-DD
// One summary per hotel: cheapest refundable vs cheapest non-refundable offer.
async function getRates(env, checkin, checkout) {
  const dateError = validateStayDates(checkin, checkout);
  if (dateError) {
    return Response.json({ error: dateError }, { status: 400 });
  }

  const list = await fetchHotelList(env);
  if (list.error) return list.error;

  const rates = await callLiteApi(env, "/hotels/rates", {
    method: "POST",
    body: JSON.stringify({
      hotelIds: list.hotels.map(hotel => hotel.id),
      checkin,
      checkout,
      occupancies: [{ adults: SEARCH.adults }],
      currency: SEARCH.currency,
      guestNationality: SEARCH.guestNationality
    })
  });
  if (rates.error) return rates.error;

  // Add each hotel's name and stars to its summary.
  const hotels = summarizeRates(rates.data).map(summary => {
    const info = list.hotels.find(hotel => hotel.id === summary.hotelId) ?? {};
    return { name: info.name, stars: info.stars, ...summary };
  });

  return Response.json({
    source: "LiteAPI sandbox (test environment, not bookable prices)",
    checkin,
    checkout,
    adults: SEARCH.adults,
    currency: SEARCH.currency,
    hotels
  });
}
