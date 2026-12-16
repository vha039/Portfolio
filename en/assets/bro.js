/* Bro: the control code from the preview follows the package. Change the package, and the old code no longer fits. */
(function () {
"use strict";
// A short checksum (FNV-1a) stands in for the application's SHA-256.
const tag = (text) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0");
};
if (typeof module === "object") { module.exports = tag; return; }
const demo = document.querySelector("[data-bro-demo]");
if (!demo) return;
const find = (name) => demo.querySelector("[data-" + name + "]");
const slider = find("hours"), again = find("preview");
const number = new Intl.NumberFormat(document.documentElement.lang === "en" ? "en-GB" : "nb-NO");
const tagOf = (hours) => tag(demo.dataset.broDemo.replace("*", hours));
let previewed = slider.dataset.previewed;
const draw = () => {
  const ok = slider.value === previewed;
  find("seen").textContent = number.format(previewed);
  find("now").textContent = number.format(slider.value);
  find("tag-seen").textContent = tagOf(previewed);
  find("tag-now").textContent = tagOf(slider.value);
  find("row").classList.toggle("is-changed", !ok);
  demo.classList.toggle("is-ok", ok);
  again.disabled = ok;
};
slider.addEventListener("input", draw);
again.addEventListener("click", () => { previewed = slider.value; draw(); slider.focus(); });
for (const el of demo.querySelectorAll("[data-live]")) el.hidden = false;
draw();
})();
