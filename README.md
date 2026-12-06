# Booking Clarity

![Tests](https://github.com/Adirbd97/booking-clarity/actions/workflows/tests.yml/badge.svg)

**"If I cancel at this date and time, how much would I owe?"**

Booking Clarity searches real hotels in any city, compares the cheapest
free-cancellation offer with the cheapest non-refundable offer for the same
board type, and calculates what you would pay if you cancelled at a moment you choose.

**Live demo:** https://adirbd97.github.io/booking-clarity/

## Features

- Search hotels in any country and city (2 adults, 1 room, 1–30 nights).
- Choose the display currency (USD, EUR, GBP, ILS, PHP, THB, JPY and more).
- For each hotel and board type (Room Only, Breakfast Included...):
  - the cheapest refundable and cheapest non-refundable offer;
  - the **price of flexibility** (how much more, or less, the refundable offer costs);
  - the free-cancellation deadline, shown in the visitor's local time.
- **"What if I cancel?"** calculator: pick a date and time, and every offer shows the fee
  with a label: Free, Partial fee, Full charge, or Unknown.
- Clear error messages (invalid city, dates, no hotels found, service unavailable).
- Responsive layout for desktop and mobile.

## Architecture

```
Browser (GitHub Pages)  ──>  Cloudflare Worker  ──>  LiteAPI sandbox
index.html, app.js,          worker/src/index.js      /data/hotels
fees.js, style.css           (keeps the API key        /hotels/rates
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
- Deadlines from the API are in UTC. The hotel's own time zone is not provided,
  so the site shows them in the visitor's local time.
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
| `worker/src/index.js` | Cloudflare Worker: the `/rates` endpoint |
| `worker/src/validate.js` | Input validation (dates, country, city, currency) |
| `worker/src/summarize.js` | Turns the LiteAPI response into a per-board comparison |
| `tests/`, `worker/tests/` | Automated tests |
| `research/` | Methodology, validation notes, policy data and a snapshot summary script |
| `.github/workflows/tests.yml` | Runs the tests on GitHub on every push |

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

38 automated tests:

- **Fee calculation (13):** equivalence partitions (free, partial, full, unknown),
  boundary values (one minute before and exactly at each deadline), non-refundable offers,
  and time zone independence.
- **Worker (25):** date and destination validation (including non-English city names,
  injection attempts such as `<script>` and `Cebu&limit=500`), and response summarizing
  (grouping by board type, ignoring zero-amount placeholder fees, regression tests).
- GitHub Actions runs every test in four time zones (Asia/Manila, UTC, Europe/London, America/New_York).

Manual and browser checks (mocked API): desktop and mobile layout, error messages,
"no hotels found", and display of HTML-like text from the API as plain text.

## Project Status

Version 2.0 - Worldwide search on real (sandbox) hotel data. See `CHANGELOG.md`.
