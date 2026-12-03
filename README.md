# Booking Clarity

![Tests](https://github.com/Adirbd97/booking-clarity/actions/workflows/tests.yml/badge.svg)

A lightweight web application that helps travelers understand
and compare hotel cancellation fees before making a booking decision.

**Live demo:** https://adirbd97.github.io/booking-clarity/

## Project Overview

Hotel cancellation policies can be confusing, especially when
comparing different room rates and cancellation deadlines.

Booking Clarity calculates and compares cancellation fees for a fixed example stay (check-in on 15 March 2027 at 14:00 Cebu time, 2 nights), based on the cancellation date and time the user selects.

## Features

- Compare two hotel room rate options side by side.
- Calculate cancellation fees based on tiered booking policies.
- Display cancellation costs in Philippine pesos (PHP), with a colored label for free, partial and full charges.
- Handle cancellation deadlines and boundary conditions.
- Use Cebu local time (UTC+8) for all calculations, regardless of the visitor's own time zone.
- Responsive layout for desktop and mobile.

## Technologies

- HTML, CSS and vanilla JavaScript (no frameworks)
- Node.js built-in test runner (`node:test`) for automated tests
- GitHub Actions for continuous integration
- GitHub Pages for hosting

## Project Structure

| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `style.css` | Visual design |
| `fees.js` | Room data and fee calculation (no page code, so it can be tested in Node) |
| `app.js` | Reads the user's input and displays the results |
| `tests/fees.test.js` | Automated tests for the fee calculation |
| `.github/workflows/tests.yml` | Runs the tests on GitHub on every push |

## How to Run

1. Download or clone this repository.
2. Open `index.html` in your web browser.
3. Select the date and time you would cancel (the check-in date is fixed in this version).
4. View and compare the calculated cancellation fees.

No installation is required to use the website.

## Testing

### Automated tests

Requires [Node.js](https://nodejs.org/) 24 or later. From the project folder, run:

```
node --test
```

The 15 tests cover the fee calculation using:

- **Equivalence partitioning:** one test for each fee tier of each room (free, partial, full charge).
- **Boundary value analysis:** a test exactly on every cancellation deadline, and one minute after it.
- **Time zone independence:** GitHub Actions runs every test in four time zones
  (Asia/Manila, UTC, Europe/London, America/New_York).
  The test dates cross the US daylight saving change on 14 March 2027.
  A version of the code that used the computer's local time instead of Cebu time
  passed in Manila but failed three tests in New York.

### Manual checks

- Page layout on desktop and on a mobile viewport (browser developer tools).
- Color contrast calculated for every text and background pair. All meet WCAG AA:
  normal text is at least 4.5:1; the yellow logo text (4.0:1) is large bold text, which requires 3:1.
- An empty date shows a clear error message instead of results.

## Assumptions and Data Disclaimer

All hotel names, room rates, and cancellation policies used in
this version are fictional and intended for demonstration and
testing purposes.

- "Free until 48 hours before check-in" includes exactly 48:00; one minute later, the fee applies.
- Cancelling after check-in time is treated as a no-show and charged the full stay.
  This jump (50% → 100% one minute after check-in for Harbor View) is an assumption
  to be verified against real hotel policies.

## Future Improvements

- Research and document real hotel cancellation policies, with sources and collection dates.
- Store room and policy data in a structured JSON file.
- Show the exact free cancellation deadline for each room.
- Analyze cancellation policy transparency from a customer experience perspective.

## Project Status

Version 1.2 - Redesigned interface, automated tests and continuous integration.
