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

// ---------- 3. SCREEN: read the input, show the results ----------
function peso(amount) {
  return "₱" + amount.toLocaleString("en-PH");
}

function formatHours(hours) {
  const totalMinutes = Math.floor(hours * 60);
  return Math.floor(totalMinutes / 60) + " h " + (totalMinutes % 60) + " min";
}

function explain(result, hoursBefore) {
  if (hoursBefore < 0) {
    return "Check-in time has already passed, so the full stay is charged.";
  }
  if (result.feePercent === 0) {
    return "Free: you are cancelling early enough under this rate.";
  }
  return "Cancelling less than " + result.freeUntil + " hours before check-in costs " +
         result.feePercent + "% of the " + peso(result.total) + " stay.";
}

function badgeFor(result) {
  if (result.feePercent === 0) return '<span class="badge badge-free">Free cancellation</span>';
  if (result.feePercent === 100) return '<span class="badge badge-full">Full charge</span>';
  return '<span class="badge badge-partial">' + result.feePercent + '% fee</span>';
}

function showResults() {
  const cancelAtText = document.getElementById("cancel-at").value;
  const output = document.getElementById("results");
  if (!cancelAtText) {
    output.innerHTML = '<p class="card message">Please choose a date and time.</p>';
    return;
  }

  const hoursBefore = hoursBeforeCheckIn(cancelAtText);
  let html = '<p class="time-left">Time before check-in: <strong>' +
             (hoursBefore >= 0 ? formatHours(hoursBefore) : "check-in has passed") +
             '</strong></p><div class="room-grid">';

  for (const room of rooms) {
    const result = calculateFee(room, hoursBefore);
    html += '<article class="card room">' +
              '<h2>' + room.name + '</h2>' +
              '<p class="room-price">' + room.nights + ' nights × ' + peso(room.pricePerNight) +
                ' = ' + peso(result.total) + '</p>' +
              '<p class="fee-label">Cancellation fee</p>' +
              '<p class="fee">' + peso(result.fee) + '</p>' +
              badgeFor(result) +
              '<p class="explanation">' + explain(result, hoursBefore) + '</p>' +
            '</article>';
  }
  html += '</div>';
  output.innerHTML = html;
}

document.getElementById("check").addEventListener("click", showResults);
showResults(); // show the default example on page load
