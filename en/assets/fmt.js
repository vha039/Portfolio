/*Shared number formatter and floating chart tooltip.*/ (function (root) {
"use strict";
function create(copy) {
  function fmt(v, dp = 0) {
    if (v === null) return ("Missing");
    if (typeof v !== "number" || !Number.isFinite(v))
      throw new Error(("The number is not finite."));
    if (!Number.isInteger(dp) || dp < 0 || dp > 100)
      throw new Error(("Invalid number precision."));
    const val = Object.is(v, -0) ? 0 : v;
    let text = Math.abs(val).toFixed(dp);
    if (text.includes("e")) {
      const [mant, exp] = text.split("e");
      const digits = mant.replace(".", "");
      text = digits.padEnd(mant.split(".")[0].length + Number(exp), "0");
      if (dp) text += "." + "0".repeat(dp);
    }
    const [intPart, frac] = text.split(".");
    const neg = val < 0 && Number(text) !== 0;
    return (
      (neg ? "\u2212" : "") +
      intPart.replace(/\B(?=(\d{3})+(?!\d))/g, (",")) +
      (frac ? (".") + frac : "")
    );
  }
  return { fmt };
}
function createTip() {
  let activeFrame = null;
  function hideFrame(frame) {
    const box = frame && frame.querySelector("[data-tip-box]");
    if (box) {
      box.hidden = true;
      box.textContent = "";
    }
    if (activeFrame === frame) activeFrame = null;
  }
  function show(frame, target) {
    const text = target && target.getAttribute("data-tip");
    const box = frame && frame.querySelector("[data-tip-box]");
    if (!text || !box) return hideFrame(frame);
    box.textContent = text;
    box.hidden = false;
    const fr = frame.getBoundingClientRect();
    const tr = target.getBoundingClientRect();
    const bw = box.offsetWidth;
    const bh = box.offsetHeight;
    const rawLeft = tr.left - fr.left + tr.width / 2 - bw / 2;
    const left = Math.max(8, Math.min(rawLeft, Math.max(8, frame.clientWidth - bw - 8)));
    let top = tr.top - fr.top - bh - 8;
    if (top < 8) top = tr.bottom - fr.top + 8;
    box.style.left = Math.round(left) + "px";
    box.style.top = Math.round(top) + "px";
    activeFrame = frame;
  }
  function attach(frame) {
    if (!frame || frame.dataset.tipBound === "1") return;
    frame.dataset.tipBound = "1";
    const hit = (node) => (node && node.closest ? node.closest("[data-tip]") : null);
    frame.addEventListener("pointerover", (event) => {
      if (event.pointerType === "touch") return;
      const target = hit(event.target);
      if (target && frame.contains(target)) show(frame, target);
    });
    frame.addEventListener("pointerout", (event) => {
      const target = hit(event.target);
      if (!target) return;
      if (event.relatedTarget && target.contains(event.relatedTarget)) return;
      hideFrame(frame);
    });
    frame.addEventListener("focusin", (event) => {
      const target = hit(event.target);
      if (target && frame.contains(target)) show(frame, target);
    });
    frame.addEventListener("focusout", (event) => {
      // Also when focus moves on inside the frame, so a tip never outlives the element it describes.
      if (!frame.contains(event.relatedTarget) || hit(event.target)) hideFrame(frame);
    });
    frame.addEventListener("keydown", (event) => {
      if (event.key === "Escape") hideFrame(frame);
    });
    const scroller = frame.querySelector(".figure-scroll");
    if (scroller) scroller.addEventListener("scroll", () => hideFrame(frame), { passive: true });
  }
  return { attach, hide: () => hideFrame(activeFrame) };
}
// Opened with ?vis=<value> (stopp from a front-page check, klinikk-a from the bi opener): the module starts in that
// state and names the element to arrive at and the control above it. After load and fonts, so neither the jump to
// #demo- nor legacy.js moves it again, the message goes about a third of the way down the screen, with the control
// above it when both fit, and takes focus.
function arrive(find, control, value = "stopp") {
  if (new URLSearchParams(location.search).get("vis") !== value) return false;
  addEventListener("load", () => document.fonts.ready.then(() => requestAnimationFrame(() => {
    const stop = find();
    if (!stop) return;
    const y = (el) => el.getBoundingClientRect().top + scrollY;
    let top = y(stop) - innerHeight / 3;
    const above = control ? y(control) - document.querySelector(".site-header").offsetHeight - 16 : top;
    if (above < top && y(stop) + stop.offsetHeight - above <= innerHeight) top = above;
    stop.tabIndex = -1;
    scrollTo(0, top);
    stop.focus({ preventScroll: true });
    // WebKit can jump back to the #anchor in the next frame, so the place is set once more there.
    requestAnimationFrame(() => scrollTo(0, top));
  })), { once: true });
  return true;
}
// Calls draw(width) when el's content width changes by a whole pixel (rotation, window resize), never in a loop. el must
// be a block whose width does not depend on what draw writes into it. The redraw waits for the next frame, so it never
// resizes el while the observer is still reporting. Focus inside el returns to the element in the same place, since a
// redraw at another width writes the same controls in the same order; a focused stop message or bi gap sentence
// returns to the new one.
function fit(el, draw) {
  let last = Math.floor(el.clientWidth), frame = 0;
  const controls = () => el.querySelectorAll("a[href], button, input, summary, [tabindex]");
  const redraw = () => {
    frame = 0;
    const w = Math.floor(el.clientWidth);
    if (w === last) return;
    last = w;
    const active = document.activeElement, inside = el.contains(active);
    const at = [...controls()].indexOf(active), stop = inside && active.matches(".demo-error, .mekko-gap");
    draw(w);
    if (!inside || el.contains(document.activeElement)) return;
    const next = stop ? el.querySelector(".demo-error, .mekko-gap") : controls()[at];
    if (stop && next) next.tabIndex = -1;
    next?.focus({ preventScroll: true });
  };
  new ResizeObserver(() => { frame ||= requestAnimationFrame(redraw); }).observe(el);
  return last;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = create(require("../runtime-copy.cjs").nb.fmt);
  module.exports.create = create;
} else {
  root.R8Fmt = create({}).fmt;
  root.R8Tip = createTip();
  root.R8Arrive = arrive;
  root.R8Fit = fit;
}
})(typeof window !== "undefined" ? window : globalThis);
