# Booking Clarity

A lightweight web application that helps travelers understand
and compare hotel cancellation fees before making a booking decision.
![Tests](https://github.com/Adirbd97/booking-clarity/actions/workflows/tests.yml/badge.svg)


## Project Overview

Hotel cancellation policies can be confusing, especially when
comparing different room rates and cancellation deadlines.

Booking Clarity calculates and compares cancellation fees for a fixed example stay (check-in on 15 March 2027 at 14:00 Cebu time, 2 nights), based on the cancellation date and time the user selects.

## Features

- Compare two hotel room rate options.
- Calculate cancellation fees based on booking policies.
- Display cancellation costs in Philippine pesos (PHP).
- Handle cancellation deadlines and boundary conditions.
- Use Cebu local time (UTC+8) for cancellation calculations.

## Technologies

- HTML
- JavaScript
- Git

## How to Run

1. Download or clone this repository.
2. Open `index.html` in your web browser.
3. Select the date and time you would cancel (the check-in date is fixed in this version).
4. View and compare the calculated cancellation fees.

No additional dependencies or installation are required.

## QA and Manual Testing

| Test Scenario | Expected Result | Status |
| --- | --- | --- |
| Harbor View - cancellation more than 48 hours before check-in | PHP 0 | Passed |
| Harbor View - cancellation exactly 48 hours before check-in | PHP 0 | Passed |
| Harbor View - cancellation 1 minute after the free cancellation deadline | PHP 4,000 | Passed |
| Island Saver - cancellation on March 10, 2027 at 10:00 for check-in on March 15 at 14:00 | PHP 3,200 | Passed |

## Data Disclaimer

All hotel names, room rates, and cancellation policies used in
this version are fictional and intended for demonstration and
testing purposes.

Cancelling after check-in time is treated as a no-show and charged the full stay. This jump (50% → 100% one minute after check-in for Harbor View) is an assumption to be verified against real hotel policies.

## Future Improvements

- Research and document real hotel cancellation policies.
- Add automated tests for calculation logic.
- Expand the dataset with additional booking options.
- Improve the user interface and accessibility.
- Analyze cancellation policy transparency from a customer
  experience perspective.

## Project Status

Version 1.0 - Functional prototype with manual testing.
