// compare.js: which option is the best value? Looks at the offers of one or two hotels
// and returns a recommendation with its reasons. No page code and no texts here:
// app.js turns each reason into a sentence in the visitor's language.
// Tested in tests/compare.test.js.

// Free cancellation is recommended when it costs at most this much more than the cheapest offer.
const FLEXIBILITY_LIMIT = 0.05; // 5%

// Every offer of one hotel (the cheapest refundable and non-refundable offer of each board type).
function offersOf(hotel) {
  return (hotel.comparisons ?? [])
    .flatMap(c => [c.cheapestRefundable, c.cheapestNonRefundable])
    .filter(Boolean);
}

// The cheapest of a list of { hotel, offer } items; on a tie, the first one wins.
function cheapestOf(items) {
  return items.reduce((best, item) => (best === null || item.offer.price < best.offer.price ? item : best), null);
}

const round2 = value => Math.round(value * 100) / 100;

// hotels: the hotel summaries from the Worker, in the order the visitor chose them.
// Returns { pick: { hotel, offer, kind } | null, reasons: [{ key, ...values }] }
// where `hotel` and `otherHotel` are positions in the `hotels` list (0 or 1).
function recommend(hotels) {
  const reasons = [];
  const items = hotels.flatMap((hotel, index) => offersOf(hotel).map(offer => ({ hotel: index, offer })));

  hotels.forEach((hotel, index) => {
    if (hotels.length > 1 && offersOf(hotel).length === 0) reasons.push({ key: "reason.hotelNoOffers", hotel: index });
  });
  if (items.length === 0) return { pick: null, reasons: [{ key: "verdict.noOffers" }] };

  const cheapest = cheapestOf(items);
  const flexible = cheapestOf(items.filter(item => item.offer.refundable));
  let pick;

  if (cheapest.offer.refundable) {
    pick = { ...cheapest, kind: "cheapestAndFlexible" };
  } else if (flexible && flexible.offer.price - cheapest.offer.price <= cheapest.offer.price * FLEXIBILITY_LIMIT) {
    pick = { ...flexible, kind: "flexibleSmallPremium" };
  } else {
    pick = { ...cheapest, kind: "cheapestNonRefundable" };
  }

  const extra = flexible ? round2(flexible.offer.price - cheapest.offer.price) : null;
  const percent = flexible ? (flexible.offer.price - cheapest.offer.price) / cheapest.offer.price : null;

  // The main reason: why this offer.
  if (pick.kind === "cheapestAndFlexible") {
    reasons.unshift({ key: "pick.cheapestAndFlexible", hotel: pick.hotel, offer: pick.offer });
  } else if (pick.kind === "flexibleSmallPremium") {
    reasons.unshift({ key: "pick.flexibleSmallPremium", hotel: pick.hotel, offer: pick.offer, extra, percent });
  } else {
    reasons.unshift({ key: "pick.cheapestNonRefundable", hotel: pick.hotel, offer: pick.offer });
    reasons.push(flexible
      ? { key: "reason.flexibleCosts", hotel: flexible.hotel, offer: flexible.offer, extra, percent }
      : { key: "reason.noFlexible" });
  }

  // Two hotels with offers: how their lowest prices compare.
  const lowest = hotels.map((hotel, index) => cheapestOf(items.filter(item => item.hotel === index)));
  if (lowest.length === 2 && lowest[0] && lowest[1]) {
    const [a, b] = lowest;
    if (a.offer.price === b.offer.price) {
      reasons.push({ key: "reason.samePrice" });
    } else {
      const [low, high] = a.offer.price < b.offer.price ? [a, b] : [b, a];
      reasons.push({ key: "reason.hotelPriceGap", hotel: low.hotel, otherHotel: high.hotel, extra: round2(high.offer.price - low.offer.price) });
    }
    if (a.offer.board.trim().toLowerCase() !== b.offer.board.trim().toLowerCase()) {
      reasons.push({ key: "reason.differentBoards", hotel: a.hotel, offer: a.offer, otherHotel: b.hotel, otherOffer: b.offer });
    }
  }

  return { pick, reasons };
}

if (typeof module !== "undefined") {
  module.exports = { FLEXIBILITY_LIMIT, recommend };
}
