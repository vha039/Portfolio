window.PortfolioLinks = {"moved":{"404.html":{},"R7.html":{},"R7_STANDALONE.html":{},"bakgrunn.html":{},"bi.html":{"claim-bi-role-short":"#rolle","oppfolging":"sporsmal.html#page-title"},"budsjett.html":{"claim-budget-role-short":"#rolle","budsjett-versjoner-tittel":"#budsjett-moduler","budsjett-versjoner":"#budsjett-moduler","oppfolging":"sporsmal.html#page-title"},"finn.html":{"language-switch":"sporsmal.html#language-switch","oversikt":"sporsmal.html#oversikt","sporsmal":"sporsmal.html#page-title","page-search":"sporsmal.html#page-title","page-results-status":"sporsmal.html#page-title","page-results":"sporsmal.html#page-title","ordliste":"sporsmal.html#ordliste","semantisk-modell":"sporsmal.html#semantisk-modell","datakorn":"sporsmal.html#page-title","dimensjon":"sporsmal.html#dimensjon","stjerneskjema":"sporsmal.html#stjerneskjema","filterkontekst":"sporsmal.html#page-title","dax":"sporsmal.html#dax","power-query":"sporsmal.html#power-query","drg":"sporsmal.html#drg","paritet":"sporsmal.html#page-title","holdout":"sporsmal.html#page-title","rullerende-validering":"sporsmal.html#rullerende-validering","proxy":"sporsmal.html#proxy","prisnivaa":"sporsmal.html#page-title","kodeagent":"sporsmal.html#page-title","styrings-bi":"sporsmal.html#page-title","vba":"sporsmal.html#page-title","arsverk":"sporsmal.html#page-title","periodisering":"sporsmal.html#periodisering","snoflakskjema":"sporsmal.html#snoflakskjema","faktatabell":"sporsmal.html#faktatabell","referansemodell":"sporsmal.html#referansemodell","akseptansekriterier":"sporsmal.html#akseptansekriterier","xgboost":"sporsmal.html#xgboost","gam":"sporsmal.html#gam","sarimax":"sporsmal.html#sarimax","token":"sporsmal.html#page-title","kildetyper":"sporsmal.html#om-siden","tema":"sporsmal.html#tema"},"gevinst.html":{"claim-benefits-role-short":"#rolle","oppfolging":"sporsmal.html#page-title"},"index.html":{"arbeidsmate":"#ki"},"ki.html":{"budsjett":"#arbeidsmate","bruksdefinisjoner":"#arbeidsmate","chapter-brukstall":"#arbeidsmate","brukstall":"#arbeidsmate"},"prognose.html":{"claim-forecast-role-short":"#rolle","tech-prognose-kjoreplan":"prognose-kode.html#kode","chapter-prognose-kjoreplan":"prognose-kode.html#kode","oppfolging":"sporsmal.html#page-title"},"sammendrag.html":{},"utfyllende.html":{}}};
(function () {
"use strict";
// A link to a line the excerpt does not have: the notice says so, in view and focused.
function unknownLine(notice) {
  notice.textContent = notice.dataset.unknownLine;
  notice.tabIndex = -1;
  notice.focus({ preventScroll: true });
  notice.scrollIntoView({ block: "center" });
}
function focusAnchor() {
  if (!location.hash || location.hash.startsWith("#/")) return;
  const notice = document.querySelector("[data-unknown-line]");
  let id;
  try {
    id = decodeURIComponent(location.hash.slice(1));
  } catch {
    if (notice) unknownLine(notice);
    return;
  }
  const filename = (location.pathname.split("/").pop() || "index").replace(/^(?!.*\.html$)(.+)$/, "$1.html");
  const entries = window.PortfolioLinks?.moved[filename];
  const target = document.getElementById(id);
  if (notice && !target && /^(?:L|(?:modul|kode|maal)-\d+-L)/.test(id)) unknownLine(notice);
  else if (notice) notice.textContent = "";
  if (target) {
    for (let parent = target; parent; parent = parent.parentElement)
      if (parent.tagName === "DETAILS") parent.open = true;
    if (!target.hasAttribute("tabindex") && target.tabIndex < 0) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  } else if (entries && Object.hasOwn(entries, id)) {
    location.replace(entries[id]);
  }
}
focusAnchor();
window.addEventListener("hashchange", focusAnchor);
// A second click on the same in-page link fires no hashchange, so it opens its target here.
document.addEventListener("click", (event) => {
  if (event.target.closest('a[href^="#"]')?.hash === location.hash) focusAnchor();
});
// The language link keeps the reader's place: same query and anchor on the other language's page.
function carryLanguage() {
  for (const link of document.querySelectorAll("#language-switch a[hreflang]"))
    link.href = link.getAttribute("href").replace(/[?#].*$/, "") + location.search + location.hash;
}
carryLanguage();
window.addEventListener("hashchange", carryLanguage);
window.addEventListener("popstate", carryLanguage);
// Copy buttons and the summary's print button exist only once this script runs.
for (const button of document.querySelectorAll("[data-copy]")) {
  button.hidden = false;
  button.addEventListener("click", async () => {
    const status = button.nextElementSibling;
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      status.textContent = button.dataset.copied;
    } catch {
      status.textContent = button.dataset.failed;
    }
  });
}
for (const button of document.querySelectorAll("[data-print]")) {
  button.hidden = false;
  button.addEventListener("click", () => window.print());
}
// A scroll box is a Tab stop only while it scrolls. The HTML's tabindex="0" keeps it reachable without script; at -1 it
// stays focusable, so R8Fit's focus restore counts the same controls. A focused box keeps its value until focus leaves.
// Checked after layout, fonts, focus moves and every redraw of an instrument.
let frame = 0;
const reach = () => {
  frame = 0;
  for (const box of document.querySelectorAll(':is(.figure-scroll, .table-scroll, .code-viewer, pre)[tabindex="0"]')) box.dataset.scrollStop = "";
  for (const box of document.querySelectorAll("[data-scroll-stop]")) {
    const stop = box.scrollWidth > box.clientWidth ? 0 : -1;
    if (box.tabIndex !== stop && box !== document.activeElement) box.tabIndex = stop;
  }
};
const later = () => { frame ||= requestAnimationFrame(reach); };
new ResizeObserver(later).observe(document.body);
new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributeFilter: ["hidden"] });
document.fonts.ready.then(later);
document.addEventListener("focusout", later);
if (!location.hash.startsWith("#/")) return;
const known = new Map([
  ["home", "index.html"],
  ["work", "index.html#arbeid"],
  ["ai", "ki.html"],
  ["about", "bakgrunn.html"],
  ["contact", "bakgrunn.html#kontakt"],
  ["library", "sporsmal.html"],
  ["summary", "sammendrag.html"],
]);
const projects = new Map([
  ["PRJ-01", "bi.html"],
  ["PRJ-03", "budsjett.html"],
  ["PRJ-04", "gevinst.html"],
  ["PRJ-05", "prognose.html"],
]);
const source = new Map([
  ["m-staff", "bi.html"],
  ["m-org", "bi.html"],
  ["m-calendar", "bi.html"],
  ...[
    "forecast-before",
    "forecast-old-entry",
    "forecast-wrapper",
    "forecast-preset",
    "forecast-compare",
    "forecast-after",
    "forecast-materialization",
    "forecast-plan",
    "forecast-executor",
    "forecast-output",
  ].map((id) => [id, "prognose.html"]),
  ...[
    "budget-state",
    "budget-rounding",
    "budget-rules",
    "budget-lookup",
    "budget-before",
    "budget-random",
  ].map((id) => [id, "budsjett.html"]),
]);
function warn(text) {
  let n = document.getElementById("legacy-message");
  if (!n) {
    n = document.createElement("p");
    n.id = "legacy-message";
    n.className = "source-note";
    n.setAttribute("role", "alert");
    document.querySelector("main")?.prepend(n);
  }
  n.textContent = text;
}
try {
  const raw = location.hash.slice(2);
  if (/%(?![0-9a-f]{2})/i.test(raw)) throw Error("encoding");
  const [route, q = ""] = raw.split("?");
  const parts = decodeURIComponent(route).split("/"),
    params = new URLSearchParams(q),
    seen = new Set();
  for (const [k] of params) {
    if (seen.has(k) || !["section", "inspect"].includes(k))
      throw Error("parameter");
    seen.add(k);
  }
  let dest;
  if (parts[0] === "work" && parts.length === 2)
    dest = projects.get(parts[1]);
  else if (parts[0] === "ai" && parts.length <= 2) {
    dest = "ki.html";
    const section = params.get("section") || parts[1];
    if (section) {
      if (section === "workflow") dest += "#arbeidsmate";
      else if (section === "usage") dest += "#arbeidsmate";
      else throw Error("section");
    }
  } else if (parts.length === 1) dest = known.get(parts[0]);
  if (!dest) throw Error("route");
  const inspect = params.get("inspect");
  if (inspect) {
    const file = source.get(inspect.replace(/^snippet:/, ""));
    if (!file) throw Error("inspect");
    dest = file + "#kilder";
  } else if (params.has("section") && parts[0] !== "ai") {
    const section = params.get("section");
    if (
      ![
        "rolle",
        "status",
        "rammer",
        "valg",
        "kilder",
        "grenser",
        "teknisk",
        "oppfolging",
      ].includes(section)
    )
      throw Error("section");
    dest =
      dest.split("#")[0] +
      "#" +
      (section === "teknisk" ? "beregningsgrunnlag" : section);
  }
  location.replace(dest);
} catch {
  warn(
    ("This older link cannot be opened automatically. Use the links on the page to find the deliverable or section."),
  );
}
})();
