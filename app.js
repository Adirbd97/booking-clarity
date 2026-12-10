// app.js: everything on the page. Reads the search form, asks our Cloudflare Worker
// for cities and live rates, and shows one card per hotel.
// Other files: fees.js (fee math), timezones.js (hotel time zone), i18n.js (all texts).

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

const DEFAULT_COUNTRY = "PH";
const DEFAULT_CITY = "Cebu City";
const MAX_NIGHTS = 30;
const MAX_CITY_SUGGESTIONS = 100; // long lists (thousands of US cities) are filtered as you type
const VISITOR_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

// ---------- State ----------

let lang = "en";
let t = createTranslator(lang);
let lastResult = null;        // the most recent /rates response, reused by the fee calculator
let hotelZone = null;         // e.g. "Asia/Bangkok" for the last search, or null if unknown
let resultsState = null;      // what the results area shows: { kind, key, values }
let formError = null;         // the current form error: { key, values, field }
let zoneMode = "mine";        // "What if I cancel?" clock: "mine" or "hotel"
const cityLists = new Map();  // countryCode -> ["Cebu City", ...], or "error" if loading failed

// ---------- Small helpers ----------

// Text from the API goes into the page as HTML, so special characters must be escaped.
// Otherwise a hotel or room name containing "<script>" could run code on our page.
function escapeHtml(text) {
  const replacements = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, character => replacements[character]);
}

// Like t(), for HTML: the translated text is escaped, then {placeholders} get ready-made HTML.
function tHtml(key, htmlValues = {}) {
  const template = escapeHtml(t(key, "count" in htmlValues ? { count: htmlValues.count } : {}));
  return template.replace(/\{(\w+)\}/g, (whole, name) => (name in htmlValues ? htmlValues[name] : whole));
}

// <bdi> keeps English names and numbers in the right order inside Hebrew sentences (and the reverse).
function bdi(text) {
  return "<bdi>" + escapeHtml(text) + "</bdi>";
}

function locale() {
  return LANGUAGES[lang].locale;
}

function money(amount, currency) {
  return new Intl.NumberFormat(locale(), { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

// A moment -> "Fri 22 Jan 2027, 3:59 am" (English) or "יום ו׳, 22 בינו׳ 2027, 3:59" (Hebrew) in `timeZone`.
function formatMoment(ms, timeZone) {
  return new Intl.DateTimeFormat(locale(), {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit", hour12: lang === "en", timeZone
  }).format(new Date(ms));
}

function countryName(code) {
  return new Intl.DisplayNames([locale()], { type: "region" }).of(code);
}

// For comparing city names: "São Paulo", "sao paulo" and " SAO PAULO " are the same city.
function normalizeName(text) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");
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

const $ = id => document.getElementById(id);

// ---------- Language ----------

// Order: ?lang=he in the address, then the visitor's last choice, then the browser language.
function initialLanguage() {
  const fromUrl = new URLSearchParams(location.search).get("lang");
  if (fromUrl in LANGUAGES) return fromUrl;
  try {
    const saved = localStorage.getItem("lang");
    if (saved in LANGUAGES) return saved;
  } catch (error) { /* storage can be blocked (private mode); not a problem */ }
  return (navigator.language || "").toLowerCase().startsWith("he") ? "he" : "en";
}

function setLanguage(newLang, save) {
  lang = newLang;
  t = createTranslator(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = LANGUAGES[lang].dir;
  if (save) {
    try { localStorage.setItem("lang", lang); } catch (error) { /* see above */ }
  }

  document.querySelectorAll("[data-i18n]").forEach(element => { element.textContent = t(element.dataset.i18n); });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(element => { element.placeholder = t(element.dataset.i18nPlaceholder); });
  document.querySelectorAll("[data-i18n-aria-label]").forEach(element => { element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel)); });
  document.querySelectorAll(".lang-button").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
  });

  fillCountries();
  fillCurrencies();
  fillZoneOptions();
  showCityStatus();
  showFormError();
  render();
}

// ---------- Form setup ----------

function fillCountries() {
  const select = $("country");
  const selected = select.value || DEFAULT_COUNTRY;
  const options = COUNTRY_CODES
    .map(code => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale()));
  select.innerHTML = options
    .map(o => '<option value="' + o.code + '"' + (o.code === selected ? " selected" : "") + ">" + escapeHtml(o.name) + "</option>")
    .join("");
}

function fillCurrencies() {
  const select = $("currency");
  const selected = select.value || "USD";
  const names = new Intl.DisplayNames([locale()], { type: "currency" });
  select.innerHTML = CURRENCIES
    .map(code => '<option value="' + code + '"' + (code === selected ? " selected" : "") + ">" +
                 code + " · " + escapeHtml(names.of(code)) + "</option>")
    .join("");
}

// Default stay: 6 weeks from today, 2 nights. Default cancel time: now.
function setDefaultDates() {
  const checkin = new Date();
  checkin.setDate(checkin.getDate() + 42);
  const checkout = new Date(checkin);
  checkout.setDate(checkout.getDate() + 2);
  $("checkin").value = toInputDate(checkin);
  $("checkout").value = toInputDate(checkout);
  $("cancel-at").value = toInputDateTime(new Date());
}

// ---------- Cities ----------

async function loadCities(countryCode) {
  if (!cityLists.has(countryCode)) {
    showCityStatus("loading");
    try {
      const response = await fetch(API_BASE + "/cities?countryCode=" + countryCode);
      if (!response.ok) throw new Error("status " + response.status);
      const body = await response.json();
      cityLists.set(countryCode, Array.isArray(body.cities) ? body.cities : []);
    } catch (error) {
      console.error("City list failed:", error);
      cityLists.set(countryCode, "error"); // the visitor can still type a city name
    }
  }
  // The visitor may have picked another country while we were waiting.
  if ($("country").value === countryCode) {
    fillCityOptions();
    showCityStatus();
  }
}

function currentCities() {
  return cityLists.get($("country").value);
}

// Short lists are offered in full. Long lists show the best matches for what was typed:
// names that start with it first, then names that contain it.
function fillCityOptions() {
  const cities = currentCities();
  const list = $("city-options");
  if (!Array.isArray(cities)) {
    list.innerHTML = "";
    return;
  }
  let shown = cities;
  if (cities.length > MAX_CITY_SUGGESTIONS) {
    const typed = normalizeName($("city").value);
    const starts = cities.filter(city => normalizeName(city).startsWith(typed));
    const contains = typed ? cities.filter(city => !normalizeName(city).startsWith(typed) && normalizeName(city).includes(typed)) : [];
    shown = starts.concat(contains).slice(0, MAX_CITY_SUGGESTIONS);
  }
  list.innerHTML = shown.map(city => '<option value="' + escapeHtml(city) + '"></option>').join("");
}

function showCityStatus(override) {
  const status = $("city-status");
  const cities = override === "loading" ? "loading" : currentCities();
  if (cities === undefined) status.textContent = "";
  else if (cities === "loading") status.textContent = t("city.loading");
  else if (cities === "error") status.textContent = t("city.unavailable");
  else if (cities.length === 0) status.textContent = t("city.noneForCountry");
  else status.textContent = t("city.count", { count: cities.length });
}

// The city exactly as the list spells it, or null if it is not in the list.
function findCity(typed) {
  const cities = currentCities();
  if (!Array.isArray(cities)) return null;
  const wanted = normalizeName(typed);
  return cities.find(city => normalizeName(city) === wanted) ?? null;
}

// ---------- Form checks (before calling the Worker) ----------

// Returns { key, values, field } for the first problem, or null when the search can run.
function checkForm() {
  const typed = $("city").value.trim();
  const cities = currentCities();
  if (!typed) return { key: "city.empty", field: "city" };
  // Only enforce the list when it loaded and has cities; otherwise the visitor may type freely.
  if (Array.isArray(cities) && cities.length > 0 && !findCity(typed)) {
    return { key: "city.notInList", values: { city: typed, countryCode: $("country").value }, field: "city" };
  }

  const checkin = $("checkin").value;
  const checkout = $("checkout").value;
  if (!checkin || !checkout) return { key: "dates.missing", field: checkin ? "checkout" : "checkin" };
  const nights = (Date.parse(checkout) - Date.parse(checkin)) / 86400000;
  if (nights < 1) return { key: "dates.order", field: "checkout" };
  if (nights > MAX_NIGHTS) return { key: "dates.max", values: { count: MAX_NIGHTS }, field: "checkout" };
  return null;
}

function showFormError() {
  const box = $("form-error");
  document.querySelectorAll("[aria-invalid]").forEach(element => element.removeAttribute("aria-invalid"));
  if (!formError) {
    box.hidden = true;
    return;
  }
  const values = { ...formError.values };
  if (values.countryCode) values.country = countryName(values.countryCode); // translated with the page
  box.textContent = t(formError.key, values);
  box.hidden = false;
  $(formError.field).setAttribute("aria-invalid", "true");
}

// ---------- "What if I cancel?" time zone ----------

function fillZoneOptions() {
  const select = $("cancel-zone");
  let options = '<option value="mine">' + escapeHtml(t("cancel.zoneMine", { zone: VISITOR_ZONE })) + "</option>";
  if (hotelZone) {
    options += '<option value="hotel">' + escapeHtml(t("cancel.zoneHotel", { zone: hotelZone })) + "</option>";
  }
  select.innerHTML = options;
  if (!hotelZone) zoneMode = "mine";
  select.value = zoneMode;
  select.disabled = !hotelZone;

  const note = $("cancel-zone-note");
  note.hidden = Boolean(hotelZone) || !lastResult;
  note.textContent = t("cancel.noHotelZone");
}

// The moment chosen in "What if I cancel?" (ms since 1970, UTC).
function cancelAtMs() {
  const value = $("cancel-at").value;
  if (!value) return Date.now();
  if (zoneMode === "hotel" && hotelZone) return zonedTimeToUtc(value, hotelZone) ?? Date.now();
  return new Date(value).getTime(); // a datetime-local value is read as the visitor's local time
}

// Writes a moment into the input, on the wall clock of the selected time zone.
function showCancelMoment(ms) {
  $("cancel-at").value = zoneMode === "hotel" && hotelZone
    ? utcToZonedInput(ms, hotelZone)
    : toInputDateTime(new Date(ms));
}

// ---------- Rendering ----------

// A deadline in hotel time, plus the visitor's time when the two clocks differ.
function momentHtml(isoUtc) {
  const ms = Date.parse(isoUtc);
  const yours = tHtml("time.yours", { time: "<strong>" + bdi(formatMoment(ms)) + "</strong>" });
  if (!hotelZone) return yours;
  const hotel = tHtml("time.hotel", { time: "<strong>" + bdi(formatMoment(ms, hotelZone)) + "</strong>" });
  const sameClock = offsetMinutes(hotelZone, ms) === -new Date(ms).getTimezoneOffset();
  return sameClock ? hotel : hotel + " · " + tHtml("time.yours", { time: bdi(formatMoment(ms)) });
}

function verdictBadge(comparison, currency) {
  const cost = comparison.flexibilityCost;
  if (cost === null) {
    const key = comparison.cheapestRefundable ? "verdict.onlyRefundable" : "verdict.onlyNonRefundable";
    return '<span class="badge badge-neutral">' + tHtml(key) + "</span>";
  }
  if (cost <= 0) {
    return '<span class="badge badge-free">' + tHtml("verdict.cheaper", { amount: bdi(money(-cost, currency)) }) + "</span>";
  }
  return '<span class="badge badge-partial">' + tHtml("verdict.extra", { amount: bdi(money(cost, currency)) }) + "</span>";
}

// The fee for one offer at the moment chosen in "What if I cancel?".
function feeLine(offer, currency, cancelMs) {
  const fee = feeAt(offer, cancelMs);
  const level = feeLevel(offer, fee);
  const amount = fee === null ? escapeHtml(t("fee.unknownAmount")) : bdi(money(fee, currency));
  return '<p class="fee-line">' + tHtml("fee.ifCancel", { amount: "<strong>" + amount + "</strong>" }) + " " +
         '<span class="badge badge-' + level + '">' + tHtml("level." + level) + "</span></p>";
}

function offerHtml(labelKey, offer, currency, cancelMs) {
  let html = '<div class="offer"><span>' + tHtml(labelKey) + "</span><strong>" + bdi(money(offer.price, currency)) + "</strong></div>" +
             '<p class="offer-detail">' + bdi(offer.room);
  if (offer.refundable) {
    html += " · " + (offer.freeCancellationUntil
      ? tHtml("offer.freeUntil", { time: momentHtml(offer.freeCancellationUntil) })
      : tHtml("offer.noDeadline"));
  }
  return html + "</p>" + feeLine(offer, currency, cancelMs);
}

function comparisonHtml(comparison, currency, cancelMs) {
  // Known board names are translated; others are shown as the hotel wrote them.
  const key = boardKey(comparison.board);
  const board = key ? tHtml(key) : bdi(comparison.board);
  let html = '<div class="board"><div class="board-head"><h4>' + board + "</h4>" +
             verdictBadge(comparison, currency) + "</div>";
  if (comparison.cheapestRefundable) {
    html += offerHtml("offer.refundable", comparison.cheapestRefundable, currency, cancelMs);
  }
  if (comparison.cheapestNonRefundable) {
    html += offerHtml("offer.nonRefundable", comparison.cheapestNonRefundable, currency, cancelMs);
  }
  return html + "</div>";
}

function hotelHtml(hotel, currency, cancelMs) {
  const stars = hotel.stars
    ? '<span class="stars" role="img" aria-label="' + escapeHtml(t("results.stars", { count: hotel.stars })) + '">' + "★".repeat(hotel.stars) + "</span>"
    : "";
  return '<article class="card hotel"><h3>' + bdi(hotel.name ?? hotel.hotelId) + " " + stars + "</h3>" +
         '<p class="offer-count">' + tHtml("results.offerCount", { count: hotel.offerCount }) + "</p>" +
         hotel.comparisons.map(c => comparisonHtml(c, currency, cancelMs)).join("") +
         "</article>";
}

function render() {
  const output = $("results");
  const state = resultsState;
  if (!state) {
    output.innerHTML = "";
    return;
  }
  if (state.kind === "loading") {
    output.innerHTML = '<p class="card loading">' + tHtml("results.loading") + "</p>";
    return;
  }
  if (state.kind === "message") {
    const values = {};
    for (const [name, value] of Object.entries(state.values ?? {})) values[name] = bdi(value);
    output.innerHTML = '<p class="card message">' + tHtml(state.key, values) + "</p>";
    return;
  }

  const result = lastResult;
  if (result.hotels.length === 0) {
    output.innerHTML = '<p class="card message">' + tHtml("results.none", { city: bdi(result.cityName) }) + "</p>";
    return;
  }
  const cancelMs = cancelAtMs();
  output.innerHTML =
    '<p class="warning">⚠ ' + tHtml("results.warning", { earlier: "<strong>" + tHtml("results.earlier") + "</strong>" }) + "</p>" +
    '<div class="hotel-list">' + result.hotels.map(h => hotelHtml(h, result.currency, cancelMs)).join("") + "</div>";
}

function showResults(state) {
  resultsState = state;
  render();
}

// ---------- Loading rates ----------

async function search(event) {
  if (event) event.preventDefault(); // stop the form from reloading the page

  formError = checkForm();
  showFormError();
  if (formError) {
    $(formError.field).focus();
    return;
  }

  const cityName = findCity($("city").value) ?? $("city").value.trim();
  $("city").value = cityName; // show the list's spelling
  const params = new URLSearchParams({
    countryCode: $("country").value,
    cityName,
    currency: $("currency").value,
    checkin: $("checkin").value,
    checkout: $("checkout").value
  });

  showResults({ kind: "loading" });

  let response, body;
  try {
    response = await fetch(API_BASE + "/rates?" + params);
    body = await response.json();
  } catch (error) {
    console.error("Live rates failed:", error); // the full reason, for debugging in DevTools
    showResults({ kind: "message", key: "error.network" });
    return;
  }

  if (!response.ok) {
    console.error("Live rates failed:", response.status, body);
    // The Worker explains invalid input (400) in English; other errors mean the service is down.
    showResults(response.status === 400
      ? { kind: "message", key: "error.input", values: { detail: body.error ?? "" } }
      : { kind: "message", key: "error.service" });
    return;
  }

  // Keep the chosen cancel moment when the hotel time zone changes (e.g. Bangkok -> Tokyo).
  const keepMoment = cancelAtMs();
  lastResult = body;
  hotelZone = hotelTimeZone(body.countryCode);
  fillZoneOptions();
  showCancelMoment(keepMoment);
  $("cancel-box").hidden = false;
  showResults({ kind: "results" });
}

// ---------- Start ----------

function start() {
  $("country").innerHTML = '<option value="' + DEFAULT_COUNTRY + '" selected></option>';
  $("city").value = DEFAULT_CITY;
  setDefaultDates();
  setLanguage(initialLanguage(), false);

  $("search-form").addEventListener("submit", search);
  $("country").addEventListener("change", () => {
    $("city").value = "";
    formError = null;
    showFormError();
    fillCityOptions();
    loadCities($("country").value);
  });
  $("city").addEventListener("input", () => {
    fillCityOptions();
    if (formError?.field === "city") {
      formError = null;
      showFormError();
    }
  });
  $("cancel-at").addEventListener("input", () => { if (lastResult) render(); });
  $("cancel-zone").addEventListener("change", event => {
    const moment = cancelAtMs(); // read with the old clock...
    zoneMode = event.target.value;
    showCancelMoment(moment);    // ...and show the same moment on the new clock
    if (lastResult) render();
  });
  document.querySelectorAll(".lang-button").forEach(button => {
    button.addEventListener("click", () => setLanguage(button.dataset.lang, true));
  });

  loadCities(DEFAULT_COUNTRY);
  search();
}

start();
