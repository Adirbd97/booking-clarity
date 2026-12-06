// fees.js: the cancellation fee calculation. No page (DOM) code here,
// so the same file runs in the browser and in the Node.js tests.
//
// An offer comes from our Worker (see worker/src/summarize.js), for example:
// { price: 8011.2, refundable: true,
//   fees: [ { from: "2027-01-22T01:59:00Z", amount: 4005.6 },
//           { from: "2027-01-25T01:59:00Z", amount: 8011.2 } ] }
// Each fee applies from its "from" moment (UTC) onward; fees are sorted by time.

// How much you would pay if you cancel this offer at the moment cancelAtMs
// (milliseconds since 1970, the format Date.getTime() returns).
// Returns null when the policy has a time we could not read, so we never guess.
function feeAt(offer, cancelAtMs) {
  if (!offer.refundable) return offer.price;

  let fee = 0;
  for (const step of offer.fees) {
    if (step.from === null) return null;
    // Conservative boundary: a fee already applies at exactly its "from" moment.
    if (Date.parse(step.from) <= cancelAtMs) fee = step.amount;
  }
  return fee;
}

// "Free", "Partial" or "Full" charge, for the colored label on the page.
function feeLevel(offer, fee) {
  if (fee === null) return "unknown";
  if (fee === 0) return "free";
  if (fee >= offer.price) return "full";
  return "partial";
}

// ---------- Make these available to Node.js tests ----------
// In the browser "module" does not exist, so this block is skipped.
if (typeof module !== "undefined") {
  module.exports = { feeAt, feeLevel };
}
