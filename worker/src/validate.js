// Checks the dates a visitor asks for before we call LiteAPI.
// Returns an error message (string), or null when the dates are valid.

const MAX_NIGHTS = 30;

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
