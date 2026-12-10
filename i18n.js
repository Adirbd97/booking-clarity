// i18n.js: every text the website shows, in English and Hebrew.
// No page code here, so it can be tested with Node (tests/i18n.test.js).
//
// Rules for adding a text:
// - Add the same key to both languages.
// - Never build a sentence by joining pieces ("Flexible is " + amount + " cheaper"):
//   word order is different in other languages. Use a {placeholder} inside one sentence.
// - Texts that depend on a number use plural forms (one / two / other), chosen with Intl.PluralRules.

const LANGUAGES = {
  en: { name: "English", dir: "ltr", locale: "en-GB" },
  he: { name: "עברית", dir: "rtl", locale: "he-IL" }
};

const STRINGS = {
  en: {
    "header.tagline": "Know what cancelling will cost before you decide.",
    "lang.switchLabel": "Language",

    "search.eyebrow": "Live hotel rates",
    "search.title": "Is flexible worth it?",
    "search.intro": "For each hotel, compare the cheapest free-cancellation rate with the cheapest non-refundable rate, for the same board type (for example, room only vs room only).",
    "field.country": "Country",
    "field.city": "City",
    "field.checkin": "Check-in",
    "field.checkout": "Check-out",
    "field.currency": "Currency",
    "search.button": "Compare hotels",
    "search.footnote": "2 adults, 1 room. Up to 6 hotels per search.",

    "city.placeholder": "Start typing, then pick from the list",
    "city.loading": "Loading cities…",
    "city.count": { one: "{count} city in the list", other: "{count} cities in the list" },
    "city.unavailable": "The city list could not be loaded. Type the city name in English.",
    "city.noneForCountry": "No cities are listed for this country.",
    "city.notInList": "“{city}” is not in the city list for {country}. Pick a city from the list.",
    "city.empty": "Pick a city from the list.",

    "dates.missing": "Choose check-in and check-out dates.",
    "dates.order": "Check-out must be at least one day after check-in.",
    "dates.max": "A stay can be at most {count} nights.",

    "cancel.title": "What if I cancel?",
    "cancel.label": "Cancel on",
    "cancel.zone": "Time zone",
    "cancel.zoneMine": "My time ({zone})",
    "cancel.zoneHotel": "Hotel time ({zone})",
    "cancel.note": "Every offer below shows what you would pay if you cancelled at this moment.",
    "cancel.noHotelZone": "This country has several time zones, so times are shown in your own time zone.",

    "results.loading": "Loading live rates…",
    "results.none": "No hotels found in {city}. Try another city from the list.",
    "results.warning": "Test data from the LiteAPI sandbox, not bookable prices. Booking sites may show an {earlier} free cancellation deadline: in our checks, the deadline from this data was 10 to 18 hours later. Always confirm before you cancel.",
    "results.earlier": "earlier",
    "results.offerCount": { one: "{count} offer compared", other: "{count} offers compared" },
    "results.stars": { one: "{count} star", other: "{count} stars" },

    "verdict.onlyRefundable": "Only free-cancellation offers",
    "verdict.onlyNonRefundable": "Only non-refundable offers",
    "verdict.cheaper": "Flexible is {amount} cheaper",
    "verdict.extra": "Flexibility costs {amount} extra",

    "board.roomOnly": "Room only",
    "board.breakfast": "Breakfast included",
    "board.halfBoard": "Half board",
    "board.fullBoard": "Full board",
    "board.allInclusive": "All inclusive",

    "offer.refundable": "Free cancellation",
    "offer.nonRefundable": "Non-refundable",
    "offer.freeUntil": "Free cancellation until {time}",
    "offer.noDeadline": "Free cancellation deadline not available",
    "time.hotel": "{time} hotel time",
    "time.yours": "{time} your time",

    "fee.ifCancel": "If you cancel then: {amount}",
    "fee.unknownAmount": "fee unknown",
    "level.free": "Free",
    "level.partial": "Partial fee",
    "level.full": "Full charge",
    "level.unknown": "Unknown",

    "error.network": "Could not load live rates. Please check your connection and try again.",
    "error.service": "The rate service is not available right now. Please try again in a few minutes.",
    "error.input": "The search could not be processed: {detail}",

    "footer.text": "Live rates come from the LiteAPI sandbox (a test environment). They are not bookable prices and can change at any time. Always check the final cancellation policy with your booking provider.",
    "footer.link": "Source code and research"
  },

  he: {
    "header.tagline": "דעו כמה יעלה לכם לבטל, עוד לפני שאתם מחליטים.",
    "lang.switchLabel": "שפה",

    "search.eyebrow": "מחירי מלונות בזמן אמת",
    "search.title": "האם הגמישות שווה את זה?",
    "search.intro": "לכל מלון, השוו את התעריף הזול ביותר עם ביטול חינם לתעריף הזול ביותר ללא החזר, באותו סוג אירוח (למשל, לינה בלבד מול לינה בלבד).",
    "field.country": "מדינה",
    "field.city": "עיר",
    "field.checkin": "צ׳ק-אין",
    "field.checkout": "צ׳ק-אאוט",
    "field.currency": "מטבע",
    "search.button": "השוואת מלונות",
    "search.footnote": "2 מבוגרים, חדר אחד. עד 6 מלונות בכל חיפוש.",

    "city.placeholder": "התחילו להקליד ובחרו מהרשימה",
    "city.loading": "טוען ערים…",
    "city.count": { one: "עיר אחת ברשימה", two: "2 ערים ברשימה", other: "{count} ערים ברשימה" },
    "city.unavailable": "לא הצלחנו לטעון את רשימת הערים. הקלידו את שם העיר באנגלית.",
    "city.noneForCountry": "אין ערים ברשימה עבור המדינה הזאת.",
    "city.notInList": "העיר „{city}” לא נמצאת ברשימת הערים של {country}. בחרו עיר מהרשימה.",
    "city.empty": "בחרו עיר מהרשימה.",

    "dates.missing": "בחרו תאריכי צ׳ק-אין וצ׳ק-אאוט.",
    "dates.order": "הצ׳ק-אאוט חייב להיות לפחות יום אחד אחרי הצ׳ק-אין.",
    "dates.max": "שהייה יכולה להימשך עד {count} לילות.",

    "cancel.title": "מה אם אבטל?",
    "cancel.label": "מועד הביטול",
    "cancel.zone": "אזור זמן",
    "cancel.zoneMine": "השעון שלי ({zone})",
    "cancel.zoneHotel": "שעון המלון ({zone})",
    "cancel.note": "ליד כל הצעה מוצג כמה תשלמו אם תבטלו ברגע הזה.",
    "cancel.noHotelZone": "במדינה הזאת יש כמה אזורי זמן, ולכן השעות מוצגות לפי אזור הזמן שלכם.",

    "results.loading": "טוען מחירים…",
    "results.none": "לא נמצאו מלונות בעיר {city}. נסו עיר אחרת מהרשימה.",
    "results.warning": "נתוני בדיקה מסביבת הניסוי של LiteAPI, לא מחירים שאפשר להזמין. אתרי הזמנות עשויים להציג מועד ביטול חינם {earlier}: בבדיקות שלנו, המועד בנתונים האלה היה מאוחר ב-10 עד 18 שעות. תמיד ודאו לפני שאתם מבטלים.",
    "results.earlier": "מוקדם יותר",
    "results.offerCount": { one: "הושוותה הצעה אחת", two: "הושוו 2 הצעות", other: "הושוו {count} הצעות" },
    "results.stars": { one: "כוכב אחד", two: "2 כוכבים", other: "{count} כוכבים" },

    "verdict.onlyRefundable": "רק הצעות עם ביטול חינם",
    "verdict.onlyNonRefundable": "רק הצעות ללא החזר",
    "verdict.cheaper": "הגמיש זול יותר ב-{amount}",
    "verdict.extra": "הגמישות עולה {amount} יותר",

    "board.roomOnly": "לינה בלבד",
    "board.breakfast": "כולל ארוחת בוקר",
    "board.halfBoard": "חצי פנסיון",
    "board.fullBoard": "פנסיון מלא",
    "board.allInclusive": "הכול כלול",

    "offer.refundable": "ביטול חינם",
    "offer.nonRefundable": "ללא החזר",
    "offer.freeUntil": "ביטול חינם עד {time}",
    "offer.noDeadline": "מועד הביטול החינמי לא זמין",
    "time.hotel": "{time} לפי שעון המלון",
    "time.yours": "{time} לפי השעון שלכם",

    "fee.ifCancel": "אם תבטלו אז: {amount}",
    "fee.unknownAmount": "העמלה לא ידועה",
    "level.free": "חינם",
    "level.partial": "עמלה חלקית",
    "level.full": "חיוב מלא",
    "level.unknown": "לא ידוע",

    "error.network": "לא הצלחנו לטעון מחירים. בדקו את החיבור לאינטרנט ונסו שוב.",
    "error.service": "שירות המחירים לא זמין כרגע. נסו שוב בעוד כמה דקות.",
    "error.input": "לא הצלחנו לבצע את החיפוש: {detail}",

    "footer.text": "המחירים מגיעים מסביבת הניסוי (sandbox) של LiteAPI. אי אפשר להזמין לפיהם, והם עשויים להשתנות בכל רגע. תמיד בדקו את מדיניות הביטול הסופית מול ספק ההזמנה.",
    "footer.link": "קוד המקור והמחקר"
  }
};

// Board names come from hotels, in English. The common ones are translated;
// any other name is shown as the hotel wrote it.
const BOARD_KEYS = {
  "room only": "board.roomOnly",
  "breakfast included": "board.breakfast",
  "bed and breakfast": "board.breakfast",
  "half board": "board.halfBoard",
  "full board": "board.fullBoard",
  "all inclusive": "board.allInclusive"
};

function boardKey(boardName) {
  return BOARD_KEYS[String(boardName).trim().toLowerCase().replace(/\s+/g, " ")] ?? null;
}

// Returns t(key, values): the text for `key` in `lang`, with {placeholders} filled in.
// A missing key falls back to English, then to the key itself, so the page never shows "undefined".
function createTranslator(lang) {
  const strings = STRINGS[lang] ?? STRINGS.en;
  const locale = LANGUAGES[lang]?.locale ?? "en-GB";
  const plurals = new Intl.PluralRules(locale);
  const numbers = new Intl.NumberFormat(locale);

  return function t(key, values = {}) {
    let text = strings[key] ?? STRINGS.en[key] ?? key;
    if (typeof text === "object") {
      // Plural forms: pick "one", "two" or "other" for values.count.
      text = text[plurals.select(values.count)] ?? text.other;
    }
    return text.replace(/\{(\w+)\}/g, (whole, name) => {
      if (!(name in values)) return whole;
      // Numbers are written the local way, e.g. 12,345.
      return typeof values[name] === "number" ? numbers.format(values[name]) : String(values[name]);
    });
  };
}

// Placeholder names used in a text, e.g. "Flexible is {amount} cheaper" -> ["amount"].
function placeholders(text) {
  const all = typeof text === "object" ? Object.values(text).join(" ") : text;
  return [...new Set((all.match(/\{(\w+)\}/g) ?? []))].sort();
}

if (typeof module !== "undefined") {
  module.exports = { LANGUAGES, STRINGS, BOARD_KEYS, boardKey, createTranslator, placeholders };
}
