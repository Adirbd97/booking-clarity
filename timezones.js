// timezones.js: the hotel's local time zone, and conversions between time zones.
// No page code here, so it can be tested with Node (tests/timezones.test.js).
//
// LiteAPI gives cancellation deadlines in UTC but not the hotel's time zone.
// Most countries use a single time zone, so the country is enough to know it.
// Countries with several time zones (US, Australia, Brazil...) map to null:
// for them the site shows the visitor's own time only, instead of guessing.

const COUNTRY_TIME_ZONES = {
  AD: "Europe/Andorra", AE: "Asia/Dubai", AF: "Asia/Kabul", AG: "America/Antigua", AI: "America/Anguilla",
  AL: "Europe/Tirane", AM: "Asia/Yerevan", AO: "Africa/Luanda", AR: "America/Argentina/Buenos_Aires",
  AS: "Pacific/Pago_Pago", AT: "Europe/Vienna", AU: null, AW: "America/Aruba", AZ: "Asia/Baku",
  BA: "Europe/Sarajevo", BB: "America/Barbados", BD: "Asia/Dhaka", BE: "Europe/Brussels",
  BF: "Africa/Ouagadougou", BG: "Europe/Sofia", BH: "Asia/Bahrain", BI: "Africa/Bujumbura",
  BJ: "Africa/Porto-Novo", BM: "Atlantic/Bermuda", BN: "Asia/Brunei", BO: "America/La_Paz", BR: null,
  BS: "America/Nassau", BT: "Asia/Thimphu", BW: "Africa/Gaborone", BY: "Europe/Minsk", BZ: "America/Belize",
  CA: null, CD: null, CF: "Africa/Bangui", CG: "Africa/Brazzaville", CH: "Europe/Zurich", CI: "Africa/Abidjan",
  CK: "Pacific/Rarotonga", CL: null, CM: "Africa/Douala", CN: "Asia/Shanghai", CO: "America/Bogota",
  CR: "America/Costa_Rica", CU: "America/Havana", CV: "Atlantic/Cape_Verde", CW: "America/Curacao",
  CY: "Asia/Nicosia", CZ: "Europe/Prague", DE: "Europe/Berlin", DJ: "Africa/Djibouti", DK: "Europe/Copenhagen",
  DM: "America/Dominica", DO: "America/Santo_Domingo", DZ: "Africa/Algiers", EC: null, EE: "Europe/Tallinn",
  EG: "Africa/Cairo", ES: null, ET: "Africa/Addis_Ababa", FI: "Europe/Helsinki", FJ: "Pacific/Fiji", FM: null,
  FO: "Atlantic/Faroe", FR: "Europe/Paris", GA: "Africa/Libreville", GB: "Europe/London", GD: "America/Grenada",
  GE: "Asia/Tbilisi", GH: "Africa/Accra", GI: "Europe/Gibraltar", GL: null, GM: "Africa/Banjul",
  GN: "Africa/Conakry", GQ: "Africa/Malabo", GR: "Europe/Athens", GT: "America/Guatemala", GU: "Pacific/Guam",
  GW: "Africa/Bissau", GY: "America/Guyana", HK: "Asia/Hong_Kong", HN: "America/Tegucigalpa", HR: "Europe/Zagreb",
  HT: "America/Port-au-Prince", HU: "Europe/Budapest", ID: null, IE: "Europe/Dublin", IL: "Asia/Jerusalem",
  IN: "Asia/Kolkata", IQ: "Asia/Baghdad", IR: "Asia/Tehran", IS: "Atlantic/Reykjavik", IT: "Europe/Rome",
  JM: "America/Jamaica", JO: "Asia/Amman", JP: "Asia/Tokyo", KE: "Africa/Nairobi", KG: "Asia/Bishkek",
  KH: "Asia/Phnom_Penh", KI: null, KM: "Indian/Comoro", KN: "America/St_Kitts", KR: "Asia/Seoul",
  KW: "Asia/Kuwait", KY: "America/Cayman", KZ: "Asia/Almaty", LA: "Asia/Vientiane", LB: "Asia/Beirut",
  LC: "America/St_Lucia", LI: "Europe/Vaduz", LK: "Asia/Colombo", LR: "Africa/Monrovia", LS: "Africa/Maseru",
  LT: "Europe/Vilnius", LU: "Europe/Luxembourg", LV: "Europe/Riga", LY: "Africa/Tripoli", MA: "Africa/Casablanca",
  MC: "Europe/Monaco", MD: "Europe/Chisinau", ME: "Europe/Podgorica", MG: "Indian/Antananarivo",
  MH: "Pacific/Majuro", MK: "Europe/Skopje", ML: "Africa/Bamako", MM: "Asia/Yangon", MN: null, MO: "Asia/Macau",
  MP: "Pacific/Saipan", MR: "Africa/Nouakchott", MS: "America/Montserrat", MT: "Europe/Malta",
  MU: "Indian/Mauritius", MV: "Indian/Maldives", MW: "Africa/Blantyre", MX: null, MY: "Asia/Kuala_Lumpur",
  MZ: "Africa/Maputo", NA: "Africa/Windhoek", NC: "Pacific/Noumea", NE: "Africa/Niamey", NG: "Africa/Lagos",
  NI: "America/Managua", NL: "Europe/Amsterdam", NO: "Europe/Oslo", NP: "Asia/Kathmandu", NR: "Pacific/Nauru",
  NZ: "Pacific/Auckland", OM: "Asia/Muscat", PA: "America/Panama", PE: "America/Lima", PF: null,
  PG: "Pacific/Port_Moresby", PH: "Asia/Manila", PK: "Asia/Karachi", PL: "Europe/Warsaw", PR: "America/Puerto_Rico",
  PS: "Asia/Hebron", PT: null, PW: "Pacific/Palau", PY: "America/Asuncion", QA: "Asia/Qatar", RE: "Indian/Reunion",
  RO: "Europe/Bucharest", RS: "Europe/Belgrade", RU: null, RW: "Africa/Kigali", SA: "Asia/Riyadh",
  SB: "Pacific/Guadalcanal", SC: "Indian/Mahe", SD: "Africa/Khartoum", SE: "Europe/Stockholm", SG: "Asia/Singapore",
  SI: "Europe/Ljubljana", SK: "Europe/Bratislava", SL: "Africa/Freetown", SM: "Europe/San_Marino", SN: "Africa/Dakar",
  SO: "Africa/Mogadishu", SR: "America/Paramaribo", SS: "Africa/Juba", ST: "Africa/Sao_Tome",
  SV: "America/El_Salvador", SX: "America/Lower_Princes", SY: "Asia/Damascus", SZ: "Africa/Mbabane",
  TC: "America/Grand_Turk", TD: "Africa/Ndjamena", TG: "Africa/Lome", TH: "Asia/Bangkok", TJ: "Asia/Dushanbe",
  TL: "Asia/Dili", TM: "Asia/Ashgabat", TN: "Africa/Tunis", TO: "Pacific/Tongatapu", TR: "Europe/Istanbul",
  TT: "America/Port_of_Spain", TV: "Pacific/Funafuti", TW: "Asia/Taipei", TZ: "Africa/Dar_es_Salaam",
  UA: "Europe/Kyiv", UG: "Africa/Kampala", US: null, UY: "America/Montevideo", UZ: "Asia/Tashkent",
  VA: "Europe/Vatican", VC: "America/St_Vincent", VE: "America/Caracas", VG: "America/Tortola",
  VI: "America/St_Thomas", VN: "Asia/Ho_Chi_Minh", VU: "Pacific/Efate", WS: "Pacific/Apia",
  XK: "Europe/Belgrade", YE: "Asia/Aden", ZA: "Africa/Johannesburg", ZM: "Africa/Lusaka", ZW: "Africa/Harare"
};

// "TH" -> "Asia/Bangkok". null when the country has several time zones, or is not in the table.
function hotelTimeZone(countryCode) {
  return COUNTRY_TIME_ZONES[countryCode] ?? null;
}

// How far a time zone is ahead of UTC at one moment, in minutes (Bangkok: +420).
// Changes during the year in zones with daylight saving time.
function offsetMinutes(timeZone, utcMs) {
  const parts = {};
  new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric"
  }).formatToParts(new Date(utcMs)).forEach(part => { parts[part.type] = Number(part.value); });
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
}

// "2027-01-22T09:59" read as a wall-clock time in `timeZone` -> the exact moment (ms since 1970, UTC).
// The offset is checked twice, because the first guess can land on the other side of a DST change.
// A time skipped by a DST change (e.g. 02:30 on the night clocks jump to 03:00) moves forward by the gap.
function zonedTimeToUtc(localDateTime, timeZone) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(localDateTime);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number);
  const wallAsUtc = Date.UTC(y, mo - 1, d, h, mi);
  const firstGuess = wallAsUtc - offsetMinutes(timeZone, wallAsUtc) * 60000;
  const secondGuess = wallAsUtc - offsetMinutes(timeZone, firstGuess) * 60000;
  return Math.max(firstGuess, secondGuess);
}

// The exact moment -> "YYYY-MM-DDTHH:MM" on the wall clock of `timeZone` (the format of datetime-local inputs).
function utcToZonedInput(utcMs, timeZone) {
  const local = new Date(utcMs + offsetMinutes(timeZone, utcMs) * 60000);
  return local.toISOString().slice(0, 16);
}

if (typeof module !== "undefined") {
  module.exports = { COUNTRY_TIME_ZONES, hotelTimeZone, offsetMinutes, zonedTimeToUtc, utcToZonedInput };
}
