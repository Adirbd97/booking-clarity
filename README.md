# Booking Clarity

![Tests](https://github.com/Adirbd97/booking-clarity/actions/workflows/tests.yml/badge.svg)

**"If I cancel at this date and time, how much would I owe?"**

Booking Clarity searches real hotels in any city, compares the cheapest
free-cancellation offer with the cheapest non-refundable offer for the same
board type, and calculates what you would pay if you cancelled at a moment you choose.

**Live demo:** https://adirbd97.github.io/booking-clarity/

Available in **English and Hebrew** (right-to-left): [English](https://adirbd97.github.io/booking-clarity/?lang=en) · [עברית](https://adirbd97.github.io/booking-clarity/?lang=he)

## Features

- Search hotels in any country: pick the country, then pick a city from its list
  (type a few letters to filter). 2 adults, 1 room, 1–30 nights.
- Choose the display currency (USD, EUR, GBP, ILS, PHP, THB, JPY and more).
- For each hotel and board type (Room Only, Breakfast Included...):
  - the cheapest refundable and cheapest non-refundable offer;
  - the **price of flexibility** (how much more, or less, the refundable offer costs);
  - the free-cancellation deadline in **hotel time** and in the visitor's own time.
- **"What if I cancel?"** calculator: pick a date and time (on your clock or the hotel's),
  and every offer shows the fee with a label: Free, Partial fee, Full charge, or Unknown.
- **English / Hebrew** switch with full right-to-left layout and Hebrew dates, numbers and
  country names (see `research/LOCALIZATION.md`).
- **City comparison report:** how much free cancellation costs in 12 cities
  (see `research/analysis/REPORT.md`).
- Clear error messages (invalid city, dates, no hotels found, service unavailable).
- Responsive layout for desktop and mobile.

## Architecture

```
Browser (GitHub Pages)  ──>  Cloudflare Worker  ──>  LiteAPI sandbox
index.html, app.js,          worker/src/index.js      /data/cities
fees.js, timezones.js,       /cities, /rates          /data/hotels
i18n.js, style.css           (keeps the API key        /hotels/rates
                              secret, validates input,
                              summarizes the response)
```

- The API key is stored only as a Cloudflare secret. It never appears in the browser or in this repository.
- The Worker validates every input before calling LiteAPI, and returns a small summary
  instead of the full response (about 100 offers per hotel).
- The browser escapes all text from the API before displaying it (protection against XSS).

## Data source and limitations

- **LiteAPI sandbox** (a free test environment). Prices are realistic but **not bookable**.
  LiteAPI support confirmed that using the sandbox for this learning project is acceptable.
- A manual validation against public booking pages (`research/VALIDATION.md`) found:
  - prices close to public prices;
  - API cancellation deadlines **10–18 hours later** than on public pages,
    so the site never presents a deadline as guaranteed;
  - resort fees (8–10%) not included.
- Deadlines from the API are in UTC, without the hotel's time zone. The site uses the time zone
  of the hotel's country. For countries with several time zones (US, Australia, Brazil, Spain...)
  it shows the visitor's own time instead of guessing.
- Up to 6 hotels per search, to keep responses fast.

## Fee rules (fees.js)

- Non-refundable offer: the full price at any time.
- Refundable offer: free until the first fee step; then the amount of the latest step that has started.
- **Conservative boundary:** a fee applies from the exact minute its step starts.
- A fee step with a missing date gives "Unknown" rather than a guess.

## Project Structure

| File | Purpose |
| --- | --- |
| `index.html` | Page structure: search form, "What if I cancel?" box, results |
| `style.css` | Visual design |
| `app.js` | Page logic: reads the form, calls the Worker, displays the results |
| `fees.js` | Fee calculation for one offer at one moment (no page code, testable in Node) |
| `timezones.js` | Hotel time zone by country, and conversions between time zones |
| `i18n.js` | Every text on the site, in English and Hebrew |
| `worker/src/index.js` | Cloudflare Worker: the `/cities` and `/rates` endpoints |
| `worker/src/cities.js` | Cleans LiteAPI's city list (duplicates, invalid names) |
| `worker/src/validate.js` | Input validation (dates, country, city, currency) |
| `worker/src/summarize.js` | Turns the LiteAPI response into a per-board comparison |
| `tests/`, `worker/tests/` | Automated tests (Node) |
| `e2e/` | Browser tests (Playwright + Chromium) |
| `research/` | Methodology, validation notes, localization QA report, policy data |
| `research/analysis/` | City comparison: data collection, analysis script, report |
| `.github/workflows/tests.yml` | Runs all tests on GitHub on every push |
| `.github/workflows/analysis.yml` | Collects new data and rebuilds the report (started by hand) |

## How to Run

Website: open `index.html` in a browser (it uses the deployed Worker).

Worker (requires a free Cloudflare account and a LiteAPI sandbox key):

```
cd worker
npx wrangler@4 secret put LITEAPI_KEY
npx wrangler@4 deploy
```

For local development, put `LITEAPI_KEY=...` in `worker/.dev.vars` (ignored by git) and run `npx wrangler@4 dev`.

## Testing

Requires Node.js 22 or later. From the project folder:

```
node --test
```

**82 unit tests** (no browser, no network):

- **Fee calculation (13):** equivalence partitions (free, partial, full, unknown),
  boundary values (one minute before and exactly at each deadline), non-refundable offers.
- **Time zones (8):** every zone in the table is real, half-hour zones, daylight saving changes.
- **Translations (11):** same keys and placeholders in both languages, plural forms, no English left in Hebrew.
- **Worker (43):** input validation, city list cleaning, and the whole Worker with a fake LiteAPI
  (routing, caching, error handling, the API key header).
- **Analysis (7):** medians, comparable pairs, CSV and chart escaping, computed findings.

**17 browser tests** (`e2e/site.e2e.mjs`) open the real page in Chromium, with a fake Worker:
city list and validation, the fee calculator at each deadline, hotel time vs visitor time,
error messages, HTML injection, Hebrew and right-to-left, and phone width. To run them:

```
npm install --no-save playwright@1.63.0
npx playwright install chromium
node --test "e2e/*.e2e.mjs"
```

GitHub Actions runs the unit tests in four time zones (Asia/Manila, UTC, Europe/London,
America/New_York) and the browser tests on every push.

## Project Status

Version 3.0 - City list, hotel time, Hebrew version, browser tests and a city comparison report. See `CHANGELOG.md`.
