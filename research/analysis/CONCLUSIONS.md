# Conclusions: The Price of Flexibility

Based on the snapshot of **10 December 2026** (check-in 21 January 2027, 2 nights, 2 adults, USD):
12 cities, 70 hotels, **100 comparable pairs** (same hotel, same board type).
All numbers come from [`REPORT.md`](REPORT.md) and [`results.csv`](results.csv).
This file is written by hand, so it must be reviewed whenever a new snapshot is collected.

## Key takeaways

1. **Flexibility is usually cheap.** The median free-cancellation rate cost **+3.7%** more than the
   non-refundable rate. Half of all pairs were between **−6.9% and +12.2%**.
2. **Non-refundable is often not a discount at all.** In **40 of 100 pairs**, the free-cancellation
   rate was the same price or *cheaper*. A traveler who picks "non-refundable" to save money
   would have paid the same or more in 4 cases out of 10.
3. **It depends on the city.** Among cities with enough data (5+ pairs), flexibility cost the most in
   **Phuket (+11.3%) and London (+11.1%)**, and nothing in **Singapore (−1.3%), Tokyo (−6.0%) and Manila (−6.9%)**.
   Seoul (3 pairs) and Tel Aviv (2 pairs) have too little data to judge.
4. **Deadlines are not standard.** Free cancellation ended a median of **73 hours (3 days)** before check-in,
   but this ranged from about 42 hours (Kuala Lumpur) to 100 hours (Tokyo). In **22 of 100 pairs** it ended
   within 48 hours of check-in; in **31** it ended 4 or more days before. A rule of thumb like
   "free until 48 hours before" would be wrong for most offers.
5. **The website's 5% rule** recommends free cancellation in **59 of 100 pairs**. In other words, for most
   stays in this sample, paying for flexibility was the sensible default.

## What this means

**For travelers:** don't assume non-refundable is cheaper. Compare both, check the exact deadline,
and convert it to the hotel's time zone. This is exactly what Booking Clarity does.

**For a booking platform (CX / Ops / Product view):**

- **Show the price of flexibility explicitly** ("+$12 for free cancellation until Mon 18 Jan, 14:00 hotel time").
  When flexibility costs nothing, a customer who books non-refundable by mistake is a likely
  complaint or refund request later.
- **Show deadlines as exact times with a time zone**, never as "X days before". Deadlines vary by
  several days between offers, even in one city.
- **Rate quality matters.** Some "pairs" compared two different rooms (see below). Matching rooms
  across suppliers is a real data problem for any platform that shows "the same room, flexible or not".

## Data quality findings

- **3 pairs differed by more than 50%** and are listed in the report for a manual check.
  All three compare different rooms: a "Chimpanzee Pod" (a capsule bed) against a "Deluxe twin Room",
  and a "Deluxe Double Room" at $98.78 against a "Deluxe Twin" at **$1,701.01**, which is almost
  certainly a data error in the test environment.
- **Robustness check:** without these 3 pairs, the overall median stays **+3.7%**, the share where
  flexibility costs nothing is 39 of 97, and the city ranking barely changes (Phuket +11.1%, tied with London).
  The conclusions above do not depend on the outliers.
- **12 of 70 hotels had no comparable pair**: 11 offered only free-cancellation rates and 1 only non-refundable.
- **Possible explanation, not verified:** offers come from different suppliers through LiteAPI, so a
  non-refundable rate from one supplier is not always a discounted version of the flexible rate from another.

## Limitations

- **Test data:** LiteAPI sandbox data, not bookable prices. Earlier manual checks
  (`research/VALIDATION.md`) found prices close to public sites, but deadlines 10–18 hours later.
- **Small, non-random sample:** up to 6 hotels per city, the ones LiteAPI lists first.
- **One date and one snapshot:** no seasonality, no day-of-week effect, no booking-window effect.
- **The cheapest offer of each type** may be a different room, even within one board type.

## What I would do next

1. **Collect weekly for a month** (the GitHub workflow makes this one click) and check whether
   the city ranking is stable.
2. **Match rooms**, not only board types, before comparing (normalize room names), and re-run the analysis.
3. **Compare booking windows:** the same stay searched 6 weeks, 2 weeks and 3 days ahead.
4. **Check a few offers against public sites again**, especially the outliers.
