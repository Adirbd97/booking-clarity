# Changelog

## 3.2 - December 2026

- First real city comparison: 12 cities, 100 comparable pairs (`research/analysis/REPORT.md`).
- Written conclusions for travelers and for a booking platform (`research/analysis/CONCLUSIONS.md`).
- Analysis: quartiles, the share where the site's 5% rule recommends flexibility, a list of pairs to check
  by hand (over 50% apart), and no "most / least expensive" city with fewer than 5 pairs.
- Chart: labels no longer overlap city names; cities with few pairs are drawn lighter.

## 3.1 - December 2026

- **Search a specific hotel by name** instead of seeing the first 6 hotels of the city.
  New Worker endpoint `/hotels`; suggestions appear after the visitor stops typing.
- **Compare two hotels** side by side.
- **"Which option is the best value?"**: a recommendation with its reasons (lowest price,
  cost of free cancellation, price gap between the hotels, the fee at the chosen cancel moment).
- **Guests:** 1 to 8 adults. "No availability" from LiteAPI is shown as "no offers", not as an error.
- 106 unit tests and 27 browser tests.

## 3.0 - December 2026

- **City list:** choose a country, then a city from its list (type to filter). Cities that are
  not in the list are stopped before any request. New Worker endpoint `/cities`, cached for a day.
- **Hotel time:** deadlines are shown in the hotel's time zone and in the visitor's time;
  "What if I cancel?" works on either clock.
- **Hebrew version** with right-to-left layout, Hebrew dates, numbers, country and board names,
  and a localization QA report (`research/LOCALIZATION.md`).
- **Browser tests** (Playwright) for the main user flows, run on GitHub on every push.
- **City comparison report:** scripts that collect and analyze rates in 12 cities, and a
  GitHub workflow to run them (`research/analysis/`).
- The form checks city and dates before calling the Worker, with clear messages.
- Fixed: `wrangler.toml` was saved under `Worker/` (capital W), which only works on Windows.
- 82 unit tests and 17 browser tests.

## 2.0 - December 2026

- Removed the fictional example hotels and the old tier-based calculator.
- Search any country and city, with a choice of currency and stay dates (1–30 nights).
- "What if I cancel?" calculator now works on the real offers returned for each hotel.
- Worker: new `/rates` parameters (`countryCode`, `cityName`, `currency`), stricter input
  validation, the `/hotels` test endpoint removed.
- Fee logic rewritten for real cancellation policies (fee steps with UTC dates).
- Added the missing `summarize.js` module and its tests.
- 38 automated tests.

## 1.3 - December 2026

- Research methodology and manual validation of LiteAPI sandbox data (`research/`).
- Cloudflare Worker that keeps the API key secret.
- Live comparison of refundable and non-refundable offers in Cebu, grouped by board type.

## 1.2

- Automated tests, time zone tests and GitHub Actions.

## 1.1

- Visual redesign.

## 1.0

- First version: two fictional rooms and a fee calculator.
