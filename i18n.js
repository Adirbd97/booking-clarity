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
    "search.intro": "Find the hotel you want, or two hotels to compare. See the cheapest free-cancellation and non-refundable rates, what cancelling would cost, and which option is the best value.",
    "field.country": "Country",
    "field.city": "City",
    "field.checkin": "Check-in",
    "field.checkout": "Check-out",
    "field.currency": "Currency",
    "field.adults": "Guests",
    "field.hotel1": "Hotel",
    "field.hotel2": "Second hotel (optional, to compare)",
    "adults.option": { one: "{count} adult", other: "{count} adults" },
    "search.button": "Check prices",
    "search.footnote": "1 room. Prices are for the whole stay.",

    "hotel.placeholder": "Type the hotel name",
    "hotel.needCity": "Choose a city first.",
    "hotel.searching": "Searching hotels…",
    "hotel.found": { one: "{count} hotel found. Pick it from the list.", other: "{count} hotels found. Pick one from the list." },
    "hotel.noneFound": "No hotels in {city} match “{name}”.",
    "hotel.searchFailed": "Hotel search is not available right now. Please try again.",
    "hotel.chosen": "Chosen: {name}",
    "hotel.required": "Type a hotel name and pick it from the list.",
    "hotel.pick": "Pick a hotel from the list of suggestions.",
    "hotel.same": "Choose two different hotels.",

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
    "results.noOffers": "No offers for these dates and number of guests. Try other dates, or fewer guests in one room.",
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

    "verdict.title": "Which option is the best value?",
    "verdict.noOffers": "There are no offers to compare for these dates and guests.",
    "verdict.rule": "Our rule: we recommend free cancellation when it costs at most {percent} more than the cheapest offer.",
    "verdict.disclaimer": "This compares price and cancellation terms only. Location, reviews and room size matter too.",
    "pick.cheapestAndFlexible": "{hotel}, {board}, for {amount}: the lowest price here, and it includes free cancellation.",
    "pick.flexibleSmallPremium": "{hotel}, {board}, for {amount} with free cancellation. It costs only {extra} ({percent}) more than the cheapest offer, so the flexibility is worth it.",
    "pick.cheapestNonRefundable": "{hotel}, {board}, for {amount}: the lowest price, but non-refundable. Choose it only if your dates are certain.",
    "reason.freeUntil": "Free cancellation until {time}.",
    "reason.feeAtMoment": "If you cancel at the time chosen in “What if I cancel?”, you would pay {amount}.",
    "reason.flexibleCosts": "Free cancellation costs {extra} ({percent}) more: {board} at {hotel} for {amount}.",
    "reason.noFlexible": "None of the offers include free cancellation.",
    "reason.hotelPriceGap": "The lowest price at {hotel} is {extra} less than at {otherHotel}.",
    "reason.samePrice": "Both hotels have the same lowest price.",
    "reason.differentBoards": "Note: the lowest prices are for different board types ({board} at {hotel}, {otherBoard} at {otherHotel}).",
    "reason.hotelNoOffers": "{hotel} has no offers for these dates and guests.",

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
    "search.intro": "מצאו את המלון שאתם רוצים, או שני מלונות להשוואה. תראו את התעריף הזול ביותר עם ביטול חינם ואת הזול ביותר ללא החזר, כמה יעלה לבטל, ומה הכי משתלם.",
    "field.country": "מדינה",
    "field.city": "עיר",
    "field.checkin": "צ׳ק-אין",
    "field.checkout": "צ׳ק-אאוט",
    "field.currency": "מטבע",
    "field.adults": "אורחים",
    "field.hotel1": "מלון",
    "field.hotel2": "מלון שני (לא חובה, להשוואה)",
    "adults.option": { one: "מבוגר אחד", two: "2 מבוגרים", other: "{count} מבוגרים" },
    "search.button": "בדיקת מחירים",
    "search.footnote": "חדר אחד. המחירים הם לכל השהייה.",

    "hotel.placeholder": "הקלידו את שם המלון",
    "hotel.needCity": "בחרו קודם עיר.",
    "hotel.searching": "מחפש מלונות…",
    "hotel.found": { one: "נמצא מלון אחד. בחרו אותו מהרשימה.", two: "נמצאו 2 מלונות. בחרו אחד מהרשימה.", other: "נמצאו {count} מלונות. בחרו אחד מהרשימה." },
    "hotel.noneFound": "לא נמצאו מלונות בעיר {city} בשם „{name}”.",
    "hotel.searchFailed": "חיפוש המלונות לא זמין כרגע. נסו שוב.",
    "hotel.chosen": "נבחר: {name}",
    "hotel.required": "הקלידו שם של מלון ובחרו אותו מהרשימה.",
    "hotel.pick": "בחרו מלון מרשימת ההצעות.",
    "hotel.same": "בחרו שני מלונות שונים.",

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
    "results.noOffers": "אין הצעות לתאריכים ולמספר האורחים האלה. נסו תאריכים אחרים, או פחות אורחים בחדר אחד.",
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

    "verdict.title": "מה הכי משתלם?",
    "verdict.noOffers": "אין הצעות להשוואה לתאריכים ולמספר האורחים האלה.",
    "verdict.rule": "הכלל שלנו: אנחנו ממליצים על ביטול חינם כשהוא עולה לכל היותר {percent} יותר מההצעה הזולה ביותר.",
    "verdict.disclaimer": "ההשוואה מתייחסת רק למחיר ולתנאי הביטול. גם המיקום, הביקורות וגודל החדר חשובים.",
    "pick.cheapestAndFlexible": "{hotel}, {board}, ב-{amount}: המחיר הנמוך ביותר כאן, והוא כולל ביטול חינם.",
    "pick.flexibleSmallPremium": "{hotel}, {board}, ב-{amount} עם ביטול חינם. זה עולה רק {extra} ({percent}) יותר מההצעה הזולה ביותר, ולכן הגמישות שווה את זה.",
    "pick.cheapestNonRefundable": "{hotel}, {board}, ב-{amount}: המחיר הנמוך ביותר, אבל ללא החזר. בחרו בו רק אם התאריכים שלכם סגורים.",
    "reason.freeUntil": "ביטול חינם עד {time}.",
    "reason.feeAtMoment": "אם תבטלו במועד שבחרתם ב„מה אם אבטל?”, תשלמו {amount}.",
    "reason.flexibleCosts": "ביטול חינם עולה {extra} ({percent}) יותר: {board} ב-{hotel} ב-{amount}.",
    "reason.noFlexible": "אף אחת מההצעות לא כוללת ביטול חינם.",
    "reason.hotelPriceGap": "המחיר הנמוך ביותר ב-{hotel} נמוך ב-{extra} מזה של {otherHotel}.",
    "reason.samePrice": "לשני המלונות יש אותו מחיר נמוך ביותר.",
    "reason.differentBoards": "שימו לב: המחירים הנמוכים ביותר הם לסוגי אירוח שונים ({board} ב-{hotel}, {otherBoard} ב-{otherHotel}).",
    "reason.hotelNoOffers": "ל-{hotel} אין הצעות לתאריכים ולמספר האורחים האלה.",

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
