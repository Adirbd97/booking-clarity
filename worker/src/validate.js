// Checks what a visitor asks for before we call LiteAPI.
// Each function returns an error message (string), or null when the input is valid.

const MAX_NIGHTS = 30;

// Currencies the website offers. LiteAPI accepts standard ISO 4217 codes.
export const CURRENCIES = [
  "USD", "EUR", "GBP", "ILS", "PHP", "THB", "JPY", "SGD", "MYR", "IDR",
  "VND", "KRW", "CNY", "HKD", "TWD", "INR", "AUD", "AED"
];

// True only for a real calendar date written as YYYY-MM-DD (rejects "2027-02-30").
function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [y, m, d] = text.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === text;
}

export function validateStayDates(checkin, checkout) {
  if (!checkin || !checkout) return "Please provide checkin and checkout, e.g. ?checkin=2027-01-26&checkout=2027-01-28";
  if (!isRealDate(checkin)) return "checkin must be a real date in YYYY-MM-DD format";
  if (!isRealDate(checkout)) return "checkout must be a real date in YYYY-MM-DD format";

  const nights = (Date.parse(checkout) - Date.parse(checkin)) / (24 * 60 * 60 * 1000);
  if (nights < 1) return "checkout must be at least one day after checkin";
  if (nights > MAX_NIGHTS) return "A stay can be at most " + MAX_NIGHTS + " nights";
  return null;
}

// Letters from any language, spaces, dots, apostrophes and hyphens. Max 60 characters.
export function isValidCityName(name) {
  return typeof name === "string" && /^[\p{L}\p{M} .'-]{1,60}$/u.test(name);
}

export function validateCountryCode(countryCode) {
  if (!countryCode || !/^[A-Z]{2}$/.test(countryCode)) {
    return "countryCode must be a two-letter country code, e.g. PH";
  }
  return null;
}

// Where to search: a two-letter country code (e.g. "PH"), a city name and a currency.
export function validateDestination(countryCode, cityName, currency) {
  const countryError = validateCountryCode(countryCode);
  if (countryError) return countryError;
  const city = (cityName ?? "").trim();
  if (city.length === 0) return "Please provide a city name";
  if (!isValidCityName(city)) {
    return "cityName can contain only letters, spaces, dots, apostrophes and hyphens (max 60 characters)";
  }
  if (!CURRENCIES.includes(currency)) {
    return "currency must be one of: " + CURRENCIES.join(", ");
  }
  return null;
}
