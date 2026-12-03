// app.js: screen code only. Uses rooms, calculateFee etc. from fees.js.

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
