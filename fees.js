// fees.js: data and fee calculation only. No page (DOM) code here.

// ---------- 1. DATA: what each room's rules say ----------
const CHECK_IN = "2027-03-15T14:00"; // Cebu local time

const rooms = [
  {
    name: "Harbor View Flexible",
    nights: 2,
    pricePerNight: 4000,
    // Read top to bottom: the first tier you qualify for is the one that applies.
    tiers: [
      { minHoursBefore: 48, feePercent: 0 },  // 48+ hours before: free
      { minHoursBefore: 0, feePercent: 50 }   // under 48 hours: 50% (one night)
    ]
  },
  {
    name: "Island Saver",
    nights: 2,
    pricePerNight: 3200,
    tiers: [
      { minHoursBefore: 168, feePercent: 0 }, // 7+ days before: free
      { minHoursBefore: 24, feePercent: 50 }, // 1-7 days before: 50%
      { minHoursBefore: 0, feePercent: 100 }  // under 24 hours: full price
    ]
  }
];

// ---------- 2. CALCULATION: pure functions, no screen code ----------
function toCebuDate(localText) {
  // "2027-03-10T10:00" -> a real moment in time, fixed to UTC+8
  return new Date(localText + ":00+08:00");
}

function hoursBeforeCheckIn(cancelAtText) {
  const ms = toCebuDate(CHECK_IN) - toCebuDate(cancelAtText);
  return ms / (1000 * 60 * 60);
}

function calculateFee(room, hoursBefore) {
  const total = room.nights * room.pricePerNight;
  const index = room.tiers.findIndex(t => hoursBefore >= t.minHoursBefore);
  const tier = room.tiers[index];
  const feePercent = tier ? tier.feePercent : 100; // after check-in: full stay
  const freeUntil = index > 0 ? room.tiers[index - 1].minHoursBefore : null;
  return { total, feePercent, fee: total * feePercent / 100, freeUntil };
}

// ---------- Make these available to Node.js tests ----------
// In the browser "module" does not exist, so this block is skipped.
if (typeof module !== "undefined") {
  module.exports = { CHECK_IN, rooms, toCebuDate, hoursBeforeCheckIn, calculateFee };
}
