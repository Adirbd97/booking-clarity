# Localization QA Report: Hebrew (RTL)

**Product:** Booking Clarity website · **Languages:** English (source), Hebrew (target)
**Version:** 3.1 · **Tested:** December 2026 · **Browser:** Chromium (desktop 1280 px, phone 360–390 px)

## Scope

- Translate every interface text into Hebrew and switch the page to right-to-left (RTL).
- Format dates, times, numbers, currencies and country names the Hebrew way.
- Find and fix internationalization (i18n) problems: places where the code made
  translation hard or produced wrong results in another language.

## How it works

| Part | Where |
| --- | --- |
| All interface texts, English and Hebrew | `i18n.js` |
| Language switch (English / עברית), saved in the browser | header, `app.js` |
| Direction and language of the page | `<html dir="rtl" lang="he">`, set by `app.js` |
| Dates, numbers, currencies, country and currency names | the browser's `Intl` API with locale `he-IL` |
| Plural forms (one / two / other) | `Intl.PluralRules` |
| The page opens in Hebrew when | the address has `?lang=he`, the visitor chose Hebrew before, or the browser language is Hebrew |

## Issues found and fixed

| ID | Area | Issue | Severity | Fix |
| --- | --- | --- | --- | --- |
| L-01 | Code (i18n) | Sentences were built by joining pieces: `"Flexibility costs " + amount + " extra"`. In Hebrew the amount sits in a different place, so this cannot be translated. | High | Every sentence is one text with a `{placeholder}`: `"הגמישות עולה {amount} יותר"`. |
| L-02 | Plurals | `"1 offers compared"`. Hebrew has its own rules: a special form for 1 ("הצעה אחת", number after the noun) and for 2. | Medium | Plural forms per language, chosen with `Intl.PluralRules` (`one`, `two`, `other`). |
| L-03 | Layout (RTL) | The warning box used `border-left`, so in Hebrew its colored edge was on the wrong side. The fee badge used `margin-left`. | Medium | CSS logical properties: `border-inline-start`, `margin-inline-start`. They follow the text direction. |
| L-04 | Mixed direction (bidi) | English hotel names, room names and amounts inside Hebrew sentences can come out in the wrong order (for example, a currency code jumping to the other side of the number). | High | Every value from the API and every amount is wrapped in `<bdi>`, which isolates its direction. Checked in close-up screenshots. |
| L-05 | Text expansion | Currency names are longer in Hebrew ("דולר אמריקאי" vs "US Dollar") and were cut off in the currency field. | Low | On wide screens the form uses three equal, wider columns. |
| L-06 | Date and time format | English shows "Fri 22 Jan 2027, 3:59 am"; Hebrew readers expect a 24-hour clock and Hebrew day and month names. | Medium | `Intl.DateTimeFormat("he-IL")` with the 24-hour clock: "יום ו׳, 22 בינו׳ 2027, 3:59". |
| L-07 | API content | Board names arrive in English ("Room Only", "Breakfast Included"). | Low | The common board names are translated ("לינה בלבד", "כולל ארוחת בוקר"). Unknown names are shown as the hotel wrote them. |
| L-08 | Country names | The country list was in English and sorted by English names. | Medium | `Intl.DisplayNames` gives Hebrew country names; the list is sorted with Hebrew collation. |
| L-09 | Server messages | The Worker's error messages are in English only. | Medium | The page checks the form first (city, dates) and shows its own translated messages. A rare server error shows a Hebrew sentence with the English detail inside it. |
| L-10 | Accessibility | Star ratings were read by screen readers as "★★★★". | Low | A translated label: "4 כוכבים" / "4 stars". |
| L-11 | Logo | In RTL the logo "BookingClarity" could flip its parts. | Low | The logo is marked `dir="ltr"`: a brand name stays as it is. |
| L-12 | Plurals | The guests list needs "1 adult" / "2 adults" in English and "מבוגר אחד" / "2 מבוגרים" in Hebrew. | Low | Plural forms in `i18n.js`. |
| L-13 | Recommendation | The recommendation sentences combine hotel names, board types, amounts and percentages. Built by joining, they could not be translated. | High | `compare.js` returns reasons as data (a key and values); each reason is one translated sentence with placeholders. |

## Known limitations (not fixed, by design)

| ID | Issue | Reason |
| --- | --- | --- |
| K-01 | Date pickers show the browser's format (for example `01/23/2027`), not the page language. | Native `<input type="date">` controls follow the browser and operating system language. A custom date picker would add a lot of code for a small gain. |
| K-02 | Hotel, room and city names stay in English. | They come from the API. Machine-translating names would make them harder to find on booking sites. |
| K-03 | Hebrew shows foreign currencies as codes ("PHP 10,935"), English as symbols ("₱10,935"). | This is the standard `he-IL` format, not a bug. |
| K-04 | The research documents and the report are in English only. | They are written for an international audience. |

## Automated checks

Translation problems are caught by tests, like code bugs:

- `tests/i18n.test.js`
  - both languages have exactly the same keys;
  - no text is empty;
  - every translation keeps the same `{placeholders}`;
  - no English words were left in Hebrew texts by mistake (brand names excepted);
  - every key used in `index.html` and `app.js` exists;
  - plural forms are correct for 1, 2 and 17.
- `e2e/site.e2e.mjs` (real browser)
  - the switch sets `dir="rtl"` and `lang="he"`;
  - every marked text on the page matches the Hebrew file;
  - results, country names and board names are in Hebrew;
  - the choice survives a reload, and `?lang=` overrides it;
  - a browser set to Hebrew opens the Hebrew page;
  - form errors are translated, including the country name;
  - no sideways scrolling at phone width, in both languages.

## Manual checks (Claude, during development)

- Read-through of all Hebrew texts by a native speaker (the project owner). **Open:** to be done after this version is deployed.
- Close-up screenshots of mixed Hebrew/English lines (badges, deadlines) to confirm reading order.
- Keyboard: the language buttons are real buttons with `aria-pressed`.
