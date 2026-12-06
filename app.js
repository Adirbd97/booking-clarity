// app.js: everything on the page. Reads the search form, asks our Cloudflare Worker
// for live rates, and shows one card per hotel. Fee math lives in fees.js.

const API_BASE = "https://booking-clarity-api.adirbd97.workers.dev";

// Same list as the Worker accepts (worker/src/validate.js).
const CURRENCIES = ["USD", "EUR", "GBP", "ILS", "PHP", "THB", "JPY", "SGD", "MYR", "IDR",
                    "VND", "KRW", "CNY", "HKD", "TWD", "INR", "AUD", "AED"];

// ISO 3166 two-letter country codes. The browser turns each code into a country name.
const COUNTRY_CODES = ("AD AE AF AG AI AL AM AO AR AS AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO " +
  "BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ES ET " +
  "FI FJ FM FO FR GA GB GD GE GH GI GL GM GN GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM " +
  "JO JP KE KG KH KI KM KN KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO " +
  "MP MR MS MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PR PS PT PW PY QA " +
  "RE RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR " +
  "TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WS XK YE ZA ZM ZW").split(" ");

let lastResult = null; // the most recent /rates response, kept so the fee calculator can reuse it

// ---------- Small helpers ----------

// Text from the API goes into the page as HTML, so special characters must be escaped.
// Otherwise a hotel or room name containing "<script>" could run code on our page.
function escapeHtml(text) {
  const replacements = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, character => replacements[character]);
}

function money(amount, currency) {
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

// "2027-01-22T01:59:00Z" -> "Fri 22 Jan 2027, 3:59 am" in the visitor's own time zone (or the one given).
function formatMoment(isoUtc, timeZone) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit", hour12: true, timeZone
  }).format(new Date(isoUtc));
}

// A Date -> "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM" in local time, the formats date inputs use.
function toInputDate(date) {
  const pad = number => String(number).padStart(2, "0");
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}
function toInputDateTime(date) {
  const pad = number => String(number).padStart(2, "0");
  return toInputDate(date) + "T" + pad(date.getHours()) + ":" + pad(date.getMinutes());
}

// ---------- Form setup ----------

function fillCountries() {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const options = COUNTRY_CODES
    .map(code => ({ code, name: names.of(code) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  document.getElementById("country").innerHTML = options
    .map(o => '<option value="' + o.code + '"' + (o.code === "PH" ? " selected" : "") + ">" + escapeHtml(o.name) + "</option>")
    .join("");
}

function fillCurrencies() {
  document.getElementById("currency").innerHTML = CURRENCIES
    .map(code => '<option value="' + code + '"' + (code === "USD" ? " selected" : "") + ">" + code + "</option>")
    .join("");
}

// Default stay: 6 weeks from today, 2 nights. Default cancel time: now.
function setDefaultDates() {
  const checkin = new Date();
  checkin.setDate(checkin.getDate() + 42);
  const checkout = new Date(checkin);
  checkout.setDate(checkout.getDate() + 2);
  document.getElementById("checkin").value = toInputDate(checkin);
  document.getElementById("checkout").value = toInputDate(checkout);
  document.getElementById("cancel-at").value = toInputDateTime(new Date());
}

// ---------- Rendering ----------

function verdictBadge(comparison, currency) {
  const cost = comparison.flexibilityCost;
  if (cost === null) {
    const only = comparison.cheapestRefundable ? "free-cancellation" : "non-refundable";
    return '<span class="badge badge-neutral">Only ' + only + " offers</span>";
  }
  if (cost <= 0) {
    return '<span class="badge badge-free">Flexible is ' + money(-cost, currency) + " cheaper</span>";
  }
  return '<span class="badge badge-partial">Flexibility costs ' + money(cost, currency) + " extra</span>";
}

// The fee for one offer at the time chosen in "What if I cancel?".
function feeLine(offer, currency, cancelAtMs) {
  const fee = feeAt(offer, cancelAtMs);
  const level = feeLevel(offer, fee);
  const labels = { free: "Free", partial: "Partial fee", full: "Full charge", unknown: "Unknown" };
  const amount = fee === null ? "fee unknown" : money(fee, currency);
  return '<p class="fee-line">If you cancel then: <strong>' + amount + "</strong> " +
         '<span class="badge badge-' + level + '">' + labels[level] + "</span></p>";
}

function offerHtml(label, offer, currency, cancelAtMs) {
  let html = '<div class="offer"><span>' + label + "</span><strong>" + money(offer.price, currency) + "</strong></div>" +
             '<p class="offer-detail">' + escapeHtml(offer.room);
  if (offer.refundable) {
    html += offer.freeCancellationUntil
      ? " · Free cancellation until <strong>" + formatMoment(offer.freeCancellationUntil) + "</strong> your time"
      : " · Free cancellation deadline not available";
  }
  return html + "</p>" + feeLine(offer, currency, cancelAtMs);
}

function comparisonHtml(comparison, currency, cancelAtMs) {
  let html = '<div class="board"><div class="board-head"><h4>' + escapeHtml(comparison.board) + "</h4>" +
             verdictBadge(comparison, currency) + "</div>";
  if (comparison.cheapestRefundable) {
    html += offerHtml("Free cancellation", comparison.cheapestRefundable, currency, cancelAtMs);
  }
  if (comparison.cheapestNonRefundable) {
    html += offerHtml("Non-refundable", comparison.cheapestNonRefundable, currency, cancelAtMs);
  }
  return html + "</div>";
}

function hotelHtml(hotel, currency, cancelAtMs) {
  const stars = hotel.stars
    ? '<span class="stars" aria-label="' + hotel.stars + ' stars">' + "★".repeat(hotel.stars) + "</span>"
    : "";
  return '<article class="card hotel"><h3>' + escapeHtml(hotel.name ?? hotel.hotelId) + " " + stars + "</h3>" +
         '<p class="offer-count">' + hotel.offerCount + " offers compared</p>" +
         hotel.comparisons.map(c => comparisonHtml(c, currency, cancelAtMs)).join("") +
         "</article>";
}

function render() {
  const output = document.getElementById("results");
  const result = lastResult;
  const cancelValue = document.getElementById("cancel-at").value;
  // A datetime-local value has no time zone; new Date() reads it as the visitor's local time.
  const cancelAtMs = cancelValue ? new Date(cancelValue).getTime() : Date.now();

  if (result.hotels.length === 0) {
    output.innerHTML = '<p class="card message">No hotels found in ' + escapeHtml(result.cityName) +
      ". Check the spelling, or try the city's English name.</p>";
    return;
  }

  output.innerHTML =
    '<p class="warning">⚠ Test data from the LiteAPI sandbox, not bookable prices. ' +
    "Booking sites may show an <strong>earlier</strong> free cancellation deadline: in our checks, " +
    "the deadline from this data was 10 to 18 hours later. Always confirm before you cancel.</p>" +
    '<div class="hotel-list">' + result.hotels.map(h => hotelHtml(h, result.currency, cancelAtMs)).join("") + "</div>";
}

// ---------- Loading ----------

async function search(event) {
  if (event) event.preventDefault(); // stop the form from reloading the page
  const output = document.getElementById("results");
  const params = new URLSearchParams({
    countryCode: document.getElementById("country").value,
    cityName: document.getElementById("city").value.trim(),
    currency: document.getElementById("currency").value,
    checkin: document.getElementById("checkin").value,
    checkout: document.getElementById("checkout").value
  });

  output.innerHTML = '<p class="card loading">Loading live rates…</p>';

  let response, body;
  try {
    response = await fetch(API_BASE + "/rates?" + params);
    body = await response.json();
  } catch (error) {
    console.error("Live rates failed:", error); // the full reason, for debugging in DevTools
    output.innerHTML = '<p class="card message">Could not load live rates. Please check your connection and try again.</p>';
    return;
  }

  if (!response.ok) {
    // The Worker sends a clear message for invalid input or LiteAPI errors.
    output.innerHTML = '<p class="card message">' + escapeHtml(body.error ?? "Something went wrong.") + "</p>";
    return;
  }

  lastResult = body;
  document.getElementById("cancel-box").hidden = false;
  render();
}

fillCountries();
fillCurrencies();
setDefaultDates();
document.getElementById("search-form").addEventListener("submit", search);
document.getElementById("cancel-at").addEventListener("input", () => { if (lastResult) render(); });
search();
