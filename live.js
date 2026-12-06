// live.js: the "Is flexible worth it?" section.
// Asks our Cloudflare Worker for live rates and shows one card per hotel.

const API_BASE = "https://booking-clarity-api.adirbd97.workers.dev";
const HOTEL_TIME_ZONE = "Asia/Manila"; // Cebu uses the same time zone (UTC+8)

// Text from the API goes into the page as HTML, so special characters must be escaped.
// Otherwise a hotel or room name containing "<script>" could run code on our page.
function escapeHtml(text) {
  const replacements = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, character => replacements[character]);
}

function pesoWhole(amount) {
  return "₱" + Math.round(amount).toLocaleString("en-PH");
}

// "2027-01-22T01:59:00Z" -> "Fri 22 Jan, 9:59 am" in the given time zone.
// No time zone = the visitor's own time zone (from their device settings).
function formatDeadline(isoUtc, timeZone) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short", day: "numeric", month: "short",
    hour: "numeric", minute: "2-digit", hour12: true,
    timeZone
  }).format(new Date(isoUtc));
}

function verdictBadge(comparison) {
  const cost = comparison.flexibilityCost;
  if (cost === null) {
    const only = comparison.cheapestRefundable ? "refundable" : "non-refundable";
    return '<span class="badge badge-neutral">Only ' + only + ' offers</span>';
  }
  if (cost <= 0) {
    return '<span class="badge badge-free">Flexible is ' + pesoWhole(-cost) + ' cheaper</span>';
  }
  return '<span class="badge badge-partial">Flexibility costs ' + pesoWhole(cost) + ' extra</span>';
}

function deadlineText(offer) {
  if (!offer.freeCancellationUntil) {
    return "Free cancellation deadline not available";
  }
  return "Free cancellation until <strong>" + formatDeadline(offer.freeCancellationUntil, HOTEL_TIME_ZONE) +
         "</strong> Cebu time (" + formatDeadline(offer.freeCancellationUntil) + " your time)";
}

function comparisonHtml(comparison) {
  const refundable = comparison.cheapestRefundable;
  const nonRefundable = comparison.cheapestNonRefundable;

  let html = '<div class="board">' +
             '<div class="board-head"><h4>' + escapeHtml(comparison.board) + '</h4>' + verdictBadge(comparison) + '</div>';

  if (refundable) {
    html += '<div class="offer"><span>Free cancellation</span><strong>' + pesoWhole(refundable.price) + '</strong></div>' +
            '<p class="offer-detail">' + escapeHtml(refundable.room) + ' · ' + deadlineText(refundable) + '</p>';
  }
  if (nonRefundable) {
    html += '<div class="offer"><span>Non-refundable</span><strong>' + pesoWhole(nonRefundable.price) + '</strong></div>' +
            '<p class="offer-detail">' + escapeHtml(nonRefundable.room) + '</p>';
  }
  return html + '</div>';
}

function hotelHtml(hotel) {
  const stars = hotel.stars ? '<span class="stars" aria-label="' + hotel.stars + ' stars">' + "★".repeat(hotel.stars) + '</span>' : "";
  return '<article class="card hotel">' +
           '<h3>' + escapeHtml(hotel.name ?? hotel.hotelId) + ' ' + stars + '</h3>' +
           '<p class="room-price">' + hotel.offerCount + ' offers compared</p>' +
           hotel.comparisons.map(comparisonHtml).join("") +
         '</article>';
}

async function loadLiveRates() {
  const checkin = document.getElementById("live-checkin").value;
  const checkout = document.getElementById("live-checkout").value;
  const output = document.getElementById("live-results");

  output.innerHTML = '<p class="card loading">Loading live rates…</p>';

  let response, body;
  try {
    response = await fetch(API_BASE + "/rates?checkin=" + encodeURIComponent(checkin) +
                           "&checkout=" + encodeURIComponent(checkout));
    body = await response.json();
  } catch (error) {
    output.innerHTML = '<p class="card message">Could not load live rates. Please check your connection and try again.</p>';
    return;
  }

  if (!response.ok) {
    // The Worker sends a clear message for invalid dates or LiteAPI errors.
    output.innerHTML = '<p class="card message">' + escapeHtml(body.error ?? "Something went wrong.") + '</p>';
    return;
  }

  if (body.hotels.length === 0) {
    output.innerHTML = '<p class="card message">No hotels found for these dates.</p>';
    return;
  }

  output.innerHTML =
    '<p class="warning">⚠ Test data from the LiteAPI sandbox, not bookable prices. ' +
    'Booking sites may show an <strong>earlier</strong> free cancellation deadline: in our checks, ' +
    'the deadline shown here was 10 to 18 hours later. Always confirm before you cancel.</p>' +
    '<div class="hotel-list">' + body.hotels.map(hotelHtml).join("") + '</div>';
}

document.getElementById("live-compare").addEventListener("click", loadLiveRates);
loadLiveRates();
