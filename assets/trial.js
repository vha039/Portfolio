/*Front-page checks: fault switches over results the build computed from the case examples.*/ (function () {
"use strict";
const box = document.querySelector("[data-trial]");
if (!box) return;
const lanes = [...box.querySelectorAll("[data-trial-lane]")];
const readout = box.querySelector("[data-trial-readout]");
const count = box.querySelector("[data-trial-count]");
const score = box.querySelector("[data-trial-score]");
const reset = box.querySelector("[data-trial-reset]");
const idle = readout.textContent;
// Stopped lanes in the order they were switched on; the readout explains the latest one.
const stopped = [];

const paint = () => {
  const latest = stopped[stopped.length - 1];
  for (const lane of lanes) {
    const on = stopped.includes(lane);
    lane.classList.toggle("is-stopped", on);
    lane.querySelector("[data-trial-switch]").setAttribute("aria-pressed", String(on));
    const value = lane.querySelector("[data-trial-value]");
    value.textContent = on ? value.dataset.stop : value.dataset.ok;
    lane.querySelector("[data-trial-why]").hidden = !on;
    box.querySelector('[data-trial-link="' + lane.dataset.trialLane + '"]').hidden = lane !== latest;
  }
  readout.textContent = latest ? latest.dataset.message : idle;
  count.textContent = String(stopped.length);
  score.hidden = !stopped.length;
  reset.disabled = !stopped.length;
  box.classList.toggle("has-stop", stopped.length > 0);
};

box.addEventListener("click", (event) => {
  const button = event.target.closest("[data-trial-switch]");
  if (button) {
    const lane = button.closest("[data-trial-lane]");
    const at = stopped.indexOf(lane);
    if (at < 0) stopped.push(lane);
    else stopped.splice(at, 1);
    paint();
  } else if (event.target.closest("[data-trial-reset]")) {
    // Reset disables itself, so a focused reset hands focus to the first switch instead of dropping it to the page.
    const focused = document.activeElement === reset;
    stopped.length = 0;
    paint();
    if (focused) lanes[0].querySelector("[data-trial-switch]").focus();
  }
});
box.classList.add("is-live");
paint();
})();
