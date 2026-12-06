// Turns a full LiteAPI rates response (hundreds of offers) into a short summary per hotel:
// for each board type, the cheapest refundable offer vs the cheapest non-refundable offer.
// Pure functions only: no network calls, so everything here can be tested with Node.

// "2027-01-22 01:59:00" + "GMT" -> "2027-01-22T01:59:00Z" (an exact moment in UTC).
// Returns null for any other time zone label, so we never guess.
export function toUtcIso(cancelTime, timezone) {
  if (timezone !== "GMT" && timezone !== "UTC") return null;
  return cancelTime.replace(" ", "T") + "Z";
}

// One LiteAPI rate -> the few fields Booking Clarity needs.
export function simplifyRate(rate) {
  const policies = rate.cancellationPolicies?.cancelPolicyInfos ?? [];
  // Some suppliers send a placeholder policy with amount 0; it does not end free cancellation.
  const charged = policies
    .filter(p => p.amount > 0)
    .map(p => ({ from: toUtcIso(p.cancelTime, p.timezone), amount: p.amount, currency: p.currency }))
    .sort((a, b) => (a.from < b.from ? -1 : 1));

  return {
    room: rate.name,
    board: rate.boardName ?? "Unknown",
    price: rate.retailRate.total[0].amount,
    currency: rate.retailRate.total[0].currency,
    refundable: rate.cancellationPolicies?.refundableTag === "RFN",
    freeCancellationUntil: charged.length > 0 ? charged[0].from : null,
    fees: charged
  };
}

function cheapest(offers) {
  if (offers.length === 0) return null;
  return offers.reduce((best, offer) => (offer.price < best.price ? offer : best));
}

// Refundable vs non-refundable for one group of comparable offers.
function compare(offers) {
  const refundable = cheapest(offers.filter(o => o.refundable));
  const nonRefundable = cheapest(offers.filter(o => !o.refundable));
  return {
    cheapestRefundable: refundable,
    cheapestNonRefundable: nonRefundable,
    // Positive: flexibility costs extra. Negative: the refundable offer is cheaper.
    flexibilityCost: refundable && nonRefundable
      ? Math.round((refundable.price - nonRefundable.price) * 100) / 100
      : null
  };
}

// One hotel from the LiteAPI response -> summary.
// Offers are compared only within the same board type (e.g. "Room Only" vs "Room Only"),
// so the price of breakfast is never counted as the price of flexibility.
// Room names are not compared: suppliers write them inconsistently.
export function summarizeHotel(hotel) {
  const offers = (hotel.roomTypes ?? []).flatMap(roomType => roomType.rates.map(simplifyRate));

  const groups = new Map();
  for (const offer of offers) {
    const key = (offer.board ?? "Unknown").trim().toLowerCase();
    if (!groups.has(key)) groups.set(key, { board: offer.board.trim(), offers: [] });
    groups.get(key).offers.push(offer);
  }

  const comparisons = [...groups.values()]
    .map(group => ({ board: group.board, offerCount: group.offers.length, ...compare(group.offers) }))
    .sort((a, b) => Math.min(...offersPrices(a)) - Math.min(...offersPrices(b)));

  return { hotelId: hotel.hotelId, offerCount: offers.length, comparisons };
}

// Prices of the two cheapest offers in a comparison, used to sort the cheapest board first.
function offersPrices(comparison) {
  return [comparison.cheapestRefundable, comparison.cheapestNonRefundable]
    .filter(Boolean)
    .map(offer => offer.price);
}

export function summarizeRates(response) {
  return (response.data ?? []).map(summarizeHotel);
}
