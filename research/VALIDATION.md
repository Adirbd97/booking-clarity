# Validation: LiteAPI sandbox vs public booking pages

**Question:** Can the LiteAPI sandbox data be trusted enough to power the live mode of Booking Clarity?

**Search settings (all sources):** Cebu City, check-in Tuesday 26 January 2027,
check-out Thursday 28 January 2027, 2 adults, 1 room.

**Collected:** API snapshot and public pages on 2026-12-05.

## Sources compared

| Source | Type | Notes |
| --- | --- | --- |
| LiteAPI `/hotels/rates`, sandbox | api | About 430 offers for 5 hotels; prices in PHP, taxes included |
| `waterfrontcasino.com-cebu.com`, `citadines.com-cebu.com` | third_party | Look like official hotel sites, but the registered domain is `com-cebu.com` |
| Official hotel websites | hotel_site | Did not show the standard rooms for these dates, so no comparison was possible |

## Case A: Waterfront Cebu City Hotel & Casino, Standard Room, Room Only

| | Public page (third party) | API |
| --- | --- | --- |
| Price, refundable | PHP 9,273 | PHP 9,181.45 (offer with the same two-step structure); cheapest refundable offer PHP 7,909.46 |
| Free cancellation until | 21 Jan 2027, 23:59 hotel time (= 15:59 GMT) | 22 Jan 2027, 10:00 GMT (same-structure offer); 01:59 GMT (cheapest offer) |
| After the deadline | From 22 Jan: EUR 66.83 (about one night). From 25 Jan: no refund | Same-structure offer: full price from 22 Jan |
| Check-in time | From 15:00 | Not in the rates response |
| Other | Resort fee 8% paid at the hotel, not included | City tax and VAT stated as included |

## Case B: Citadines Cebu City, Executive Studio, Room Only

| | Public page (third party) | API |
| --- | --- | --- |
| Price, refundable | EUR 197.93 (PHP price not yet recorded) | PHP 10,707.53 to 13,541.59 across offers |
| Free cancellation until | 23 Jan 2027, 23:59 hotel time (= 15:59 GMT) | 24 Jan 2027, 01:59 GMT (offer at PHP 13,028.07) |
| After the deadline | From 24 Jan: EUR 196.72 (almost the full price) | Full price |
| Check-in time | From 14:00 | Not in the rates response |
| Other | Resort fee 10% paid at the hotel, not included | City tax and VAT stated as included |

## Findings

1. **Prices are in the same range.** For Waterfront, the API offer with the same
   policy structure was within 1% of the public price.
2. **Deadlines are later in the API, in every comparison (10 to 18 hours).**
   This is the risky direction: a traveler who trusted the API deadline could cancel
   "in time" and still be charged.
3. **Partial fees do not always match.** The public page charged about one night
   after the first deadline; the matching API offer charged the full price.
4. **The displayed total is not the full cost.** Both public pages add a resort fee
   (8-10%) payable at the hotel.
5. **Check-in times differ between hotels** (14:00 and 15:00), so a fixed
   "hours before check-in" model does not fit real policies.

## Decision

Use the sandbox data for the live mode, with these rules:

- Label all live data clearly: sandbox data, not bookable prices, may change at any time.
- Show cancellation deadlines in the hotel's local time and the visitor's local time,
  with a warning that the booking provider's deadline may be earlier.
- Do not present any API deadline as guaranteed.

## Limitations

- Two hotels compared, against third-party pages, not the hotels' own websites.
- One search date; prices and policies change over time.
