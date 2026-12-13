/*Antipode stage: the game loads into the page only when the visitor asks for it.*/ (function () {
"use strict";
const stage = document.querySelector("[data-stage]");
if (!stage) return;
// Modules and the game's service worker need a served page, so from a file the poster and the note are all there is.
if (location.protocol === "file:") {
  stage.querySelector("[data-stage-file]").hidden = false;
  return;
}
const screen = stage.querySelector("[data-stage-screen]");
const poster = screen.querySelector("img");
const play = stage.querySelector("[data-stage-play]");
const close = stage.querySelector("[data-stage-close]");
const wide = window.matchMedia("(min-width: 720px)");
let frame = null;

const sync = () => {
  play.hidden = Boolean(frame) || !wide.matches;
  close.hidden = !frame;
  poster.hidden = Boolean(frame);
  stage.classList.toggle("is-playing", Boolean(frame));
};
// Removing the frame stops the sound and frees the game's one-tab lock.
const stop = (refocus) => {
  if (!frame) return;
  frame.remove();
  frame = null;
  sync();
  if (refocus) play.focus();
};
play.addEventListener("click", () => {
  frame = document.createElement("iframe");
  frame.title = stage.dataset.title;
  frame.allowFullscreen = true;
  frame.addEventListener("load", () => frame && frame.focus());
  frame.src = stage.dataset.src;
  screen.append(frame);
  sync();
  // The whole stage in view, so the arrow keys never have a reason to scroll the page.
  stage.scrollIntoView({ block: "start" });
  close.focus();
});
close.addEventListener("click", () => stop(true));
stage.querySelector(".anti-open").addEventListener("click", () => stop(false));
wide.addEventListener("change", () => {
  if (!wide.matches) stop(false);
  sync();
});
sync();
})();
