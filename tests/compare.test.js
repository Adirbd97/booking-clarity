// Tests for compare.js: the "Which option is the best value?" recommendation.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { recommend } = require("../compare.js");

const offer = (price, refundable, board = "Room Only") => ({ room: "Room", board, price, currency: "USD", refundable, fees: [] });
// One hotel with the given board comparisons.
const hotel = (...comparisons) => ({ comparisons });
const board = (refundable, nonRefundable) => ({
  board: (refundable ?? nonRefundable).board, cheapestRefundable: refundable, cheapestNonRefundable: nonRefundable
});
const keys = result => result.reasons.map(r => r.key);

test("the cheapest offer has free cancellation: pick it", () => {
  const result = recommend([hotel(board(offer(95, true), offer(100, false)))]);
  assert.equal(result.pick.kind, "cheapestAndFlexible");
  assert.equal(result.pick.offer.price, 95);
  assert.equal(keys(result)[0], "pick.cheapestAndFlexible");
});

test("free cancellation costs up to 5% more: pick the flexible offer (boundary: exactly 5%)", () => {
  const result = recommend([hotel(board(offer(105, true), offer(100, false)))]);
  assert.equal(result.pick.kind, "flexibleSmallPremium");
  assert.equal(result.reasons[0].extra, 5);
  assert.equal(result.reasons[0].percent, 0.05);
});

test("free cancellation costs more than 5%: pick the cheapest, and say what flexibility costs (boundary: 5.01%)", () => {
  const result = recommend([hotel(board(offer(105.01, true), offer(100, false)))]);
  assert.equal(result.pick.kind, "cheapestNonRefundable");
  assert.deepEqual(keys(result), ["pick.cheapestNonRefundable", "reason.flexibleCosts"]);
  assert.equal(result.reasons[1].extra, 5.01);
});

test("no offer has free cancellation: pick the cheapest and say so", () => {
  const result = recommend([hotel(board(null, offer(100, false)))]);
  assert.deepEqual(keys(result), ["pick.cheapestNonRefundable", "reason.noFlexible"]);
});

test("two hotels: the cheaper one is picked, with the price gap", () => {
  const result = recommend([
    hotel(board(offer(130, true), offer(120, false))),
    hotel(board(offer(98, true), offer(110, false)))
  ]);
  assert.equal(result.pick.hotel, 1);
  assert.equal(result.pick.kind, "cheapestAndFlexible");
  const gap = result.reasons.find(r => r.key === "reason.hotelPriceGap");
  assert.deepEqual([gap.hotel, gap.otherHotel, gap.extra], [1, 0, 22]);
});

test("two hotels: a small premium at the OTHER hotel can still win", () => {
  // Hotel 0 non-refundable 100; hotel 1 flexible 103 (3% more) -> flexible at hotel 1.
  const result = recommend([hotel(board(null, offer(100, false))), hotel(board(offer(103, true), null))]);
  assert.equal(result.pick.hotel, 1);
  assert.equal(result.pick.kind, "flexibleSmallPremium");
});

test("two hotels with the same lowest price", () => {
  const result = recommend([hotel(board(offer(100, true), null)), hotel(board(offer(100, true), null))]);
  assert.equal(result.pick.hotel, 0, "a tie goes to the first hotel");
  assert.ok(keys(result).includes("reason.samePrice"));
});

test("two hotels whose lowest prices are for different board types: a note is added", () => {
  const result = recommend([
    hotel(board(offer(100, true, "Room Only"), null)),
    hotel(board(offer(110, true, "Breakfast Included"), null))
  ]);
  assert.ok(keys(result).includes("reason.differentBoards"));
});

test("one hotel has no offers: the other is picked, with a note", () => {
  const result = recommend([hotel(), hotel(board(offer(100, false), null))]);
  assert.equal(result.pick.hotel, 1);
  assert.ok(keys(result).includes("reason.hotelNoOffers"));
  assert.ok(!keys(result).includes("reason.hotelPriceGap"));
});

test("no offers at all: no pick", () => {
  assert.deepEqual(recommend([hotel(), hotel()]), { pick: null, reasons: [{ key: "verdict.noOffers" }] });
  assert.deepEqual(recommend([{ hotelId: "x", offerCount: 0, comparisons: [] }]).pick, null);
});

test("offers of every board type are considered", () => {
  const result = recommend([hotel(
    board(offer(150, true, "Breakfast Included"), offer(140, false, "Breakfast Included")),
    board(offer(120, true, "Room Only"), offer(125, false, "Room Only"))
  )]);
  assert.equal(result.pick.offer.price, 120);
  assert.equal(result.pick.offer.board, "Room Only");
});
