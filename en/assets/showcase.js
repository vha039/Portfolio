(function () {
"use strict";
// Exhibits on bi and prognose: a metric switch, highlights and inline details. Without this script the controls stay
// hidden, every diagram link leads to the table row with the same facts, and the charts show skill.
const all = (root, selector) => [...root.querySelectorAll(selector)];
for (const box of all(document, "[data-enhance]")) box.hidden = false;
const press = (group, button) => all(group, "button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
const chip = (event, name) => event.target.closest(`[data-chips="${name}"] button`);
// The row a link points to, shown as a short list of the table's own column names and values.
function showDetail(card, link) {
  const row = document.getElementById(decodeURIComponent(link.hash.slice(1)));
  if (!card || !row) return false;
  const heads = all(row.closest("table"), "thead th").map((th) => th.textContent);
  const [name, ...cells] = all(row, "th, td").map((cell) => cell.textContent);
  const title = document.createElement("strong");
  title.textContent = name;
  const list = document.createElement("dl");
  cells.forEach((text, i) => {
    const item = document.createElement("div"), term = document.createElement("dt"), value = document.createElement("dd");
    term.textContent = heads[i + 1];
    value.textContent = text;
    item.append(term, value);
    list.append(item);
  });
  card.replaceChildren(title, list);
  card.hidden = false;
  return true;
}

// BI: pointing at a table lights up the tables it links to; choosing it pins the highlight and shows details.
for (const star of all(document, "[data-star]")) {
  const nodes = all(star, ".star-node");
  const card = star.parentElement.querySelector("[data-detail]");
  let pinned = null;
  const trace = (node) => {
    const links = node ? node.dataset.links.split("|") : [];
    star.classList.toggle("is-tracing", Boolean(node));
    for (const other of nodes) {
      other.classList.toggle("is-active", other === node);
      other.classList.toggle("is-related", links.includes(other.dataset.table));
    }
  };
  for (const node of nodes) {
    node.addEventListener("pointerenter", () => trace(node));
    node.addEventListener("focus", () => trace(node));
    node.addEventListener("click", (event) => {
      if (!showDetail(card, node)) return;
      event.preventDefault();
      pinned = node;
      trace(node);
    });
  }
  star.addEventListener("pointerleave", () => trace(pinned));
  star.parentElement.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !pinned) return;
    const node = pinned;
    pinned = null;
    card.hidden = true;
    trace(null);
    node.focus();
  });
  star.addEventListener("focusout", (event) => { if (!star.contains(event.relatedTarget)) trace(pinned); });
}

// Forecast: switch every small multiple, and the note above them, between skill, MAE and RMSE.
for (const group of all(document, '[data-chips="metric"]')) {
  const showcase = group.closest(".showcase");
  group.addEventListener("click", (event) => {
    const metric = chip(event, "metric");
    if (!metric) return;
    press(group, metric);
    // toggleAttribute, because SVG elements have no hidden property.
    for (const item of all(showcase, "[data-metric]")) item.toggleAttribute("hidden", item.dataset.metric !== metric.dataset.value);
  });
}
})();
