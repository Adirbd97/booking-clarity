# Research Methodology (Version 3.0)

Status: **in progress.** First API snapshot collected and partially validated (see `VALIDATION.md`).

## Approach (updated after the feasibility test)

- **Primary data:** hotel rates and cancellation policies from the **LiteAPI sandbox**
  (free test environment; the paid production key is out of scope for this project).
  Each pull is saved as a dated snapshot.
- **Validation:** selected offers are compared manually against public booking pages
  for the same hotel, room and dates.
- **Limitation:** sandbox data is not a bookable price, and cancellation deadlines
  were found to differ from public booking pages by several hours (see `VALIDATION.md`).

## Research questions

1. **Price of flexibility:** For the same room and dates, how much more does a
   free-cancellation rate cost than a non-refundable rate?
2. **Deadlines:** When does free cancellation end (hours before check-in),
   and what is charged after that?
3. **Clarity for the customer:** How clearly is the policy written?
   Is the deadline an exact date and time? Is the time zone stated?
   Could a traveler misunderstand it?

## Scope

> The research sample below is fixed to Cebu so results are comparable.
> The website itself (version 2.0) can search any city; see the README.

- **City:** Cebu City and Mactan, Philippines (first round).
- **Sample:** 10 hotels: 3 budget, 4 mid-range, 3 upscale.
- **Search settings (identical for every hotel):**
  - Check-in: Tuesday 26 January 2027 (after the Sinulog festival, before Chinese New Year)
  - Stay: 2 nights, 2 adults, 1 room
  - Room: the cheapest standard double room that offers both rate types
  - Currency shown: PHP
- **Unit of comparison:** a *pair* of rates for the same room and dates
  (one flexible, one non-refundable). If a hotel offers only one type, it is recorded with a note.

## Sources

- API: LiteAPI sandbox, accessed with a personal sandbox key (never published).
  LiteAPI support confirmed in writing (December 2026) that using the sandbox
  for this non-commercial learning project is acceptable.
- Manual validation: the hotel's own official website where it shows the room;
  otherwise a public booking page, recorded as `platform` or `third_party`.
- Before labelling a source as `hotel_site`, confirm the domain belongs to the hotel
  (for example, via the hotel's Google Maps listing). Sites such as `*.com-cebu.com`
  look official but are third-party resellers.
- Public pages are checked **manually**. No automated scraping.

## Recording rules

- Copy the policy text **word for word** into the `*_text` columns.
  Our interpretation (for example, hours before check-in) goes in separate columns.
- Record the exact date and time each row was collected, with the time zone.
  Prices and policies change over time.
- Save a screenshot of each policy locally in `research/evidence/`
  (excluded from Git; the source URL and collection time are the public record).
- Each row has a `status`:
  - `verified`: the value is stated explicitly on the source page.
  - `interpreted`: we derived the value from the wording (explain in `notes`).
  - `unknown`: the source does not say.

## Data file

`policies.csv`, one row per rate. Columns:

| Column | Meaning |
| --- | --- |
| `id` | Row number |
| `city` | City |
| `hotel_name` | Hotel name as shown on the source |
| `hotel_category` | budget / mid / upscale |
| `source_type` | api / hotel_site / platform / third_party |
| `source_name` | Website name |
| `source_url` | Page where the policy was found |
| `collected_at` | When the row was collected, e.g. `2026-12-06 14:30 Asia/Jerusalem` |
| `check_in` | Check-in date searched |
| `nights` | Number of nights |
| `room_type` | Room name as shown |
| `rate_name` | Rate name as shown |
| `refundable` | yes / no / partial |
| `price_total` | Total price for the stay as shown |
| `currency` | Currency of the price |
| `taxes_included` | yes / no / unknown |
| `cancel_policy_text` | Exact cancellation wording, copied |
| `free_cancel_hours_before` | Our interpretation: hours before check-in when free cancellation ends (blank if none) |
| `fee_after_deadline` | Our interpretation: e.g. `first night`, `100%` |
| `deadline_time_zone_stated` | yes / no |
| `status` | verified / interpreted / unknown |
| `notes` | Anything unclear or unusual |

## City comparison (version 3)

A second, automated study compares the price of flexibility between cities.
Details and results: `research/analysis/REPORT.md`.

- **Cities:** `research/analysis/cities.json` (10 Asian cities, plus Tel Aviv and London for reference).
- **Same search everywhere:** check-in 6 weeks after collection, 2 nights, 2 adults, USD.
- **Collection:** `collect.mjs` calls the public Worker for one city at a time and saves a dated snapshot
  in `research/analysis/data/`. It can also run on GitHub (Actions → Collect analysis data).
- **Analysis:** `analyze.mjs` builds `results.csv`, `summary.json`, the chart and `REPORT.md`.
  Every number in the report comes from the script, not from hand editing. The script has its own tests.
- **Free-cancellation deadline:** measured in hours before check-in, assuming check-in at 14:00 hotel time.
  The hotel time zone comes from the country (`timezones.js`); countries with several time zones are left out of this measure.

## Known limitations

- A small sample (10 hotels, one city, one date) shows patterns, not statistically general results.
- Prices depend on the search date and dates searched; the analysis compares rates
  collected at the same time for the same stay.
