# Changelog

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
