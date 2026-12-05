// Booking Clarity API: a small server between the website and LiteAPI.
// The LiteAPI key is stored as a secret (env.LITEAPI_KEY) and never sent to the browser.

const LITEAPI_BASE = "https://api.liteapi.travel/v3.0";

export default {
  async fetch(request, env) {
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

    return Response.json({ error: "Not found" }, { status: 404 });
  }
};

// Returns a short list of hotels in Cebu City from LiteAPI.
async function getHotels(env) {
  if (!env.LITEAPI_KEY) {
    return Response.json({ error: "Server is missing the LITEAPI_KEY secret" }, { status: 500 });
  }

  const apiUrl = LITEAPI_BASE + "/data/hotels?countryCode=PH&cityName=Cebu%20City&limit=5";

  let response;
  try {
    response = await fetch(apiUrl, {
      headers: { "X-API-Key": env.LITEAPI_KEY, "accept": "application/json" }
    });
  } catch (error) {
    return Response.json({ error: "Could not reach LiteAPI" }, { status: 502 });
  }

  if (!response.ok) {
    return Response.json({ error: "LiteAPI returned status " + response.status }, { status: 502 });
  }

  const body = await response.json();
  // Send the browser only the fields it needs, not the full LiteAPI response.
  const hotels = body.data.map(hotel => ({
    id: hotel.id,
    name: hotel.name,
    stars: hotel.stars
  }));

  return Response.json({ source: "LiteAPI sandbox", hotels });
}