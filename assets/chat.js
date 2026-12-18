/* The portfolio chat. Nothing is sent before the visitor uses it; chats, files and choices stay in this browser. */
(function () {
"use strict";
const app = document.querySelector("[data-chat]");
if (!app) return;
const find = (name) => app.querySelector("[data-" + name + "]");
const make = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
const icon = (name) => { const svg = app.querySelector("template").content.querySelector("[data-icon=" + name + "]").cloneNode(true); return svg; };
const english = document.documentElement.lang === "en";
const still = matchMedia("(prefers-reduced-motion: reduce)");
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
const service = (local ? location.origin : app.dataset.chat) + "/chat";
const engines = { opus: { name: "Opus 5.5", maker: "Anthropic" }, neon: { name: "Gemini 4 Neon", maker: "Google" } };
const other = (model) => (model === "opus" ? "neon" : "opus");
const limits = { files: 10, megabytes: 20 };
const log = find("log"), form = find("form"), box = find("text"), picker = find("picker"), tray = find("tray"), status = find("status"), side = find("side");

// Choices in localStorage; chats with their files in IndexedDB. Without storage the chat still works until the page closes.
const KEY = "portfolio.chat";
const choice = { model: "opus", level: "medium", custom: "", current: "" };
try { Object.assign(choice, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch {}
if (!engines[choice.model]) choice.model = "opus";
const remember = () => { try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch {} };
const database = new Promise((ok) => {
  try {
    const request = indexedDB.open("portfolio-chat", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("chats", { keyPath: "id" });
    request.onsuccess = () => ok(request.result);
    request.onerror = () => ok(null);
  } catch { ok(null); }
});
const stored = async (mode, work) => {
  const db = await database;
  if (!db) return null;
  return new Promise((ok) => {
    const change = db.transaction("chats", mode), request = work(change.objectStore("chats"));
    change.oncomplete = () => ok(request.result);
    change.onerror = change.onabort = () => { status.textContent = ("Samtalen kunne ikke lagres i denne nettleseren."); ok(null); };
  });
};
let chats = [], chat = null, pending = [], running = null;
const save = () => { chat.updated = Date.now(); if (!chats.includes(chat)) chats.unshift(chat); choice.current = chat.id; remember(); drawList(); return stored("readwrite", (s) => s.put(chat)); };

/* Markdown to nodes: text never becomes HTML, and only links to the site's own pages are made clickable. */
const safeLink = (href) => {
  if (href === "mailto:" + app.dataset.email) return href;
  try { const url = new URL(href); return url.protocol === "https:" && /(^|\.)vhaaland\.no$/.test(url.hostname) ? url.href : null; } catch { return null; }
};
const anchor = (href, children) => make("a", { href, target: href.startsWith("https") ? "_blank" : "", rel: "noopener" }, ...children);
function inline(text) {
  const nodes = [];
  const pattern = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|\*([^*\s][^*]*)\*|(https:\/\/[^\s)<>]+[^\s)<>.,:;!?])|([\w.+-]+@[\w-]+\.[a-z]+)/g;
  let from = 0;
  for (const m of text.matchAll(pattern)) {
    if (m.index > from) nodes.push(text.slice(from, m.index));
    from = m.index + m[0].length;
    if (m[1]) nodes.push(make("code", {}, m[1]));
    else if (m[2]) nodes.push(make("strong", {}, ...inline(m[2])));
    else if (m[3]) { const href = safeLink(m[4]); nodes.push(...(href ? [anchor(href, inline(m[3]))] : inline(m[3]))); }
    else if (m[5]) nodes.push(make("em", {}, ...inline(m[5])));
    else { const href = safeLink(m[6] || "mailto:" + m[7]); nodes.push(href ? anchor(href, [m[0].replace(/^https:\/\//, "")]) : m[0]); }
  }
  if (from < text.length) nodes.push(text.slice(from));
  return nodes;
}
function markdown(source) {
  const out = document.createDocumentFragment(), lines = source.replace(/\r/g, "").split("\n");
  const item = /^(\s*)(?:[-*•]|(\d+)[.)])\s+(.*)$/, cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^\s*```/.test(line)) {
      const code = [];
      for (i++; i < lines.length && !/^\s*```/.test(lines[i]); i++) code.push(lines[i]);
      i++; out.append(make("pre", { tabIndex: 0 }, make("code", {}, code.join("\n"))));
    } else if (/^\s*\|/.test(line) && /^\s*\|?[\s:|-]+$/.test(lines[i + 1] || "") && (lines[i + 1] || "").includes("-")) {
      const row = (line, tag) => make("tr", {}, ...cells(line).map((cell) => make(tag, {}, ...inline(cell))));
      const body = make("tbody"), head = make("thead", {}, row(line, "th"));
      for (i += 2; i < lines.length && /^\s*\|/.test(lines[i]); i++) body.append(row(lines[i], "td"));
      out.append(make("div", { className: "chat-table", tabIndex: 0 }, make("table", {}, head, body)));
    } else if (/^#{1,6}\s/.test(line)) {
      out.append(make("h3", {}, ...inline(line.replace(/^#+\s+/, "").replace(/\*\*/g, "")))); i++;
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) i++;
    else if (item.test(line)) {
      const list = make(line.match(item)[2] ? "ol" : "ul");
      if (line.match(item)[2] > 1) list.start = line.match(item)[2];
      for (; i < lines.length && (item.test(lines[i]) || /^\s{2,}\S/.test(lines[i])); i++) {
        const m = lines[i].match(item), last = list.lastElementChild;
        if (!m) last.append(" ", ...inline(lines[i].trim()));
        else if (m[1].length >= 2 && last) {
          if (!/^[OU]L$/.test(last.lastElementChild?.tagName)) last.append(make(m[2] ? "ol" : "ul"));
          last.lastElementChild.append(make("li", {}, ...inline(m[3])));
        } else list.append(make("li", {}, ...inline(m[3])));
      }
      out.append(list);
    } else {
      const text = [];
      for (; i < lines.length && lines[i].trim() && !item.test(lines[i]) && !/^(#{1,6}\s|\s*\||\s*```)/.test(lines[i]) || !text.length; i++) text.push(lines[i].trim());
      out.append(make("p", {}, ...inline(text.join(" "))));
    }
  }
  return out;
}

/* The wave between the two names shows the choice: its swell sits by the chosen model, the deeper level adds strands,
   and it runs while an answer is on its way. */
const wave = find("wave"), strands = [...wave.querySelectorAll("path")];
const now = { at: 0, edge: 0, depth: 0, swell: 1, kick: 0, phase: 0 };
const goal = () => ({ at: choice.model === "opus" ? .2 : .8, edge: choice.model === "opus" ? 0 : 1, depth: choice.level === "high" ? 1 : 0, swell: running ? 1.25 : 1 });
function drawWave() {
  // Fewer turns in a narrow slot, so the lines stay apart.
  const room = Math.max(.35, Math.min(1, wave.clientWidth / 340)), reach = .23 + (1 - room) * .16, fan = .42 + .22 * Math.sin(now.phase * .35);
  strands.forEach((path, n) => {
    const visible = Math.max(0, Math.min(1, n < 2 ? 1 : now.depth * strands.length - n + 1));
    let d = "";
    for (let x = 0; x <= 400; x += 4) {
      const t = x / 400, hill = Math.exp(-(((t - now.at) / reach) ** 2)) + .07;
      const turn = t * (17 + now.edge * 22) * room - now.phase + n * fan;
      const soft = Math.sin(turn), sharp = Math.asin(Math.sin(turn)) * .64 + Math.sin(turn * 2) * .16;
      d += (x ? "L" : "M") + x + " " + (28 - hill * (11 + now.depth * 4) * (now.swell + now.kick * .25) * (1 - n * .15) * (soft + (sharp - soft) * now.edge)).toFixed(2);
    }
    path.setAttribute("d", d);
    path.style.opacity = (visible * (1 - n * .14)).toFixed(2);
  });
}
let frame = 0, last = 0;
function tick(time) {
  const step = Math.min(50, time - last || 16) / 1000, target = goal();
  last = time;
  let moving = Boolean(running);
  for (const key of ["at", "edge", "depth", "swell"]) {
    const gap = target[key] - now[key];
    if (Math.abs(gap) > .002) { now[key] += gap * Math.min(1, step * 7); moving = true; } else now[key] = target[key];
  }
  now.kick *= Math.exp(-step * 5);
  now.phase += step * (running ? 5.5 + now.kick * 4 : 2.4 * Math.abs(target.at - now.at) * 4);
  drawWave();
  frame = moving || now.kick > .02 ? requestAnimationFrame(tick) : 0;
}
function moveWave() {
  if (still.matches) { Object.assign(now, goal(), { swell: 1, kick: 0 }); drawWave(); return; }
  if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
}

/* Model, depth and the visitor's own instructions */
const radios = [...app.querySelectorAll("input[name=engine]")], depth = find("depth"), tune = find("tune"), sheet = find("sheet");
function drawChoice() {
  app.dataset.engine = choice.model;
  app.dataset.level = choice.level;
  for (const radio of radios) radio.checked = radio.value === choice.model;
  depth.setAttribute("aria-checked", String(choice.level === "high"));
  // The recipient is named by the upload button, beside waiting files and under the composer.
  for (const node of app.querySelectorAll("[data-maker]")) node.textContent = engines[choice.model].maker;
  tune.classList.toggle("is-on", Boolean(choice.custom));
  find("tune-state").textContent = choice.custom ? ("på") : "";
  moveWave();
}
const choose = (model) => { choice.model = model; remember(); drawChoice(); };
for (const radio of radios) radio.addEventListener("change", () => choose(radio.value));
wave.addEventListener("click", (event) => {
  const area = wave.getBoundingClientRect(), model = event.clientX < area.left + area.width / 2 ? "opus" : "neon";
  if (!radios.find((r) => r.value === model).disabled) choose(model);
});
depth.addEventListener("click", () => { choice.level = choice.level === "high" ? "medium" : "high"; remember(); drawChoice(); });
tune.addEventListener("click", () => { find("custom").value = choice.custom; closeSide(); sheet.showModal(); });
sheet.addEventListener("click", (event) => {
  if (event.target.dataset.example) { const area = find("custom"); area.value = (area.value.trim() + "\n" + event.target.dataset.example).trim(); area.focus(); }
  if (event.target === sheet || event.target.closest("[data-close]")) sheet.close();
  if (event.target.closest("[data-keep]")) { choice.custom = find("custom").value.trim(); remember(); drawChoice(); sheet.close(); }
});

/* Files: pictures are scaled down here, everything else goes as it is. */
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const typeOf = (file) => {
  const end = file.name.toLowerCase().split(".").pop();
  if (/^image\//.test(file.type)) return "image/jpeg";
  return { pdf: "application/pdf", docx: DOCX, txt: "text/plain", md: "text/markdown", csv: "text/csv" }[end] || null;
};
const base64 = (blob) => new Promise((ok, no) => { const reader = new FileReader(); reader.onload = () => ok(reader.result.split(",")[1] || ""); reader.onerror = no; reader.readAsDataURL(blob); });
async function shrink(file) {
  const picture = await createImageBitmap(file), scale = Math.min(1, 2200 / Math.max(picture.width, picture.height));
  const canvas = make("canvas", { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) }), pen = canvas.getContext("2d");
  pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return new Promise((ok) => canvas.toBlob(ok, "image/jpeg", .9));
}
const sizeOf = (files) => files.reduce((sum, file) => sum + file.data.length * .75, 0);
async function addFiles(list) {
  status.textContent = "";
  status.classList.remove("is-quiet");
  for (const file of list) {
    const type = typeOf(file), used = [...(chat?.messages || []).flatMap((m) => m.files || []), ...pending];
    if (!type) { status.textContent = file.name + ": " + ("kan ikke leses. Bruk PDF, Word (.docx), bilde eller tekst."); continue; }
    if (used.length >= limits.files) { status.textContent = ("En samtale kan ha opptil 10 filer. Start en ny samtale for å legge til flere."); break; }
    try {
      const data = await base64(type === "image/jpeg" ? await shrink(file) : file);
      if (!data) throw new Error("empty");
      if (sizeOf(used) + data.length * .75 > limits.megabytes * 1e6) { status.textContent = file.name + ": " + ("Filene i samtalen blir for store. Grensen er 20 MB til sammen."); continue; }
      pending.push({ name: file.name, type, data });
    } catch { status.textContent = file.name + ": " + ("kan ikke leses. Bruk PDF, Word (.docx), bilde eller tekst."); }
  }
  drawTray();
}
const chip = (file) => make("span", { className: "chat-file" }, icon("file"), make("span", {}, file.name));
function drawTray() {
  const maker = make("span", {}, engines[choice.model].maker);
  maker.dataset.maker = "";
  tray.replaceChildren(...pending.map((file) => {
    const item = chip(file), drop = make("button", { type: "button", title: ("Fjern") }, icon("close"));
    drop.setAttribute("aria-label", ("Fjern") + " " + file.name);
    drop.addEventListener("click", () => { pending = pending.filter((f) => f !== file); drawTray(); box.focus(); });
    item.append(drop);
    return item;
  }), make("span", { className: "chat-to" }, ("Sendes til") + " ", maker));
  tray.hidden = !pending.length;
}
// However a file arrives, the usual question about it is filled in, ready to send or change.
const bring = async (files) => { await addFiles(files); if (pending.length && !box.value.trim()) box.value = ("Hvor godt passer Vegard til denne stillingen?"); grow(); box.focus(); };
find("attach").addEventListener("click", () => picker.click());
picker.addEventListener("change", async () => { await bring([...picker.files]); picker.value = ""; });
box.addEventListener("paste", (event) => { if (event.clipboardData.files.length) { event.preventDefault(); bring([...event.clipboardData.files]); } });
app.addEventListener("dragover", (event) => { if ([...event.dataTransfer.types].includes("Files")) { event.preventDefault(); app.classList.add("is-drop"); } });
app.addEventListener("dragleave", (event) => { if (!app.contains(event.relatedTarget)) app.classList.remove("is-drop"); });
app.addEventListener("drop", (event) => { if (!event.dataTransfer.files.length) return; event.preventDefault(); app.classList.remove("is-drop"); bring([...event.dataTransfer.files]); });

/* Saved chats */
const day = new Intl.DateTimeFormat(english ? "en-GB" : "nb-NO", { day: "numeric", month: "short" });
function drawList() {
  find("list").replaceChildren(...chats.map((entry) => {
    const open = make("button", { type: "button", className: "chat-open" }, make("span", {}, entry.title), make("small", {}, day.format(entry.updated)));
    if (entry === chat) open.setAttribute("aria-current", "true");
    open.addEventListener("click", () => { show(entry); closeSide(); });
    const drop = make("button", { type: "button", className: "chat-drop", title: ("Slett samtalen") }, icon("trash"));
    drop.setAttribute("aria-label", ("Slett samtalen") + ": " + entry.title);
    drop.addEventListener("click", () => {
      chats = chats.filter((c) => c !== entry);
      stored("readwrite", (s) => s.delete(entry.id));
      if (entry === chat) show(null); else drawList();
      find("new").focus();
    });
    return make("li", {}, open, drop);
  }));
  find("none").hidden = chats.length > 0;
}
function show(entry) {
  running?.abort();
  chat = entry || { id: String(Date.now()) + Math.random().toString(36).slice(2, 7), title: "", updated: 0, messages: [] };
  choice.current = entry ? entry.id : "";
  remember();
  // A chat saved before files were tied to a provider: a file has gone to every model that answered after it.
  chat.messages.forEach((m, i) => { if (m.files?.length && !m.to) m.to = [...new Set(chat.messages.slice(i + 1).filter((n) => n.role === "assistant").map((n) => n.model))]; });
  log.replaceChildren(...chat.messages.map(drawMessage));
  if (chat.messages.at(-1)?.role === "user") log.append(failure(("Dette spørsmålet fikk ikke noe svar.")));
  app.classList.toggle("is-empty", !chat.messages.length);
  finish();
  drawList();
  log.scrollTop = log.scrollHeight;
}
const closeSide = () => { side.classList.remove("is-open"); find("menu").setAttribute("aria-expanded", "false"); };
find("menu").addEventListener("click", () => find("menu").setAttribute("aria-expanded", String(side.classList.toggle("is-open"))));
app.querySelector(".chat-main").addEventListener("click", (event) => { if (!event.target.closest("[data-menu]")) closeSide(); });
find("new").addEventListener("click", () => { show(null); closeSide(); box.focus(); });
app.addEventListener("keydown", (event) => { if (event.key === "Escape" && side.classList.contains("is-open")) { closeSide(); find("menu").focus(); } });

/* Messages */
const badge = (message) => make("p", { className: "chat-by" }, make("i"), engines[message.model].name + (message.level === "high" ? " · " + ("Grundig").toLowerCase() : ""));
const sourceLinks = (sources = []) => sources.length ? [make("p", { className: "chat-sources" }, make("span", {}, ("Slått opp:")), ...sources.map((s) => anchor(s.url, [s.title])))] : [];
function drawMessage(message) {
  if (message.role === "user") return make("div", { className: "chat-mine" }, ...(message.files || []).map(chip), make("p", {}, message.text));
  const node = make("div", { className: "chat-answer" }, badge(message), markdown(message.text), ...sourceLinks(message.sources));
  node.dataset.by = message.model;
  return node;
}
function tools() {
  log.querySelector(".chat-tools")?.remove();
  const message = chat.messages.at(-1);
  if (running || message?.role !== "assistant") return;
  const clip = make("button", { type: "button" }, ("Kopier")), again = make("button", { type: "button" }, ("Spør") + " " + engines[other(message.model)].name);
  clip.addEventListener("click", async () => { try { await navigator.clipboard.writeText(message.text); clip.textContent = ("Kopiert"); } catch { clip.textContent = ("Kunne ikke kopiere"); } });
  again.addEventListener("click", () => { choose(other(message.model)); deliver(true); });
  again.hidden = radios.find((r) => r.value === other(message.model)).disabled;
  log.lastElementChild.append(make("p", { className: "chat-tools" }, clip, again));
}
function failure(text, swap = false) {
  const retry = make("button", { type: "button" }, ("Prøv igjen")), node = make("div", { className: "chat-fail", role: "alert" }, make("p", {}, ...inline(text)), retry);
  retry.addEventListener("click", () => { node.remove(); deliver(); });
  if (swap && !radios.find((r) => r.value === other(choice.model)).disabled) {
    const change = make("button", { type: "button" }, ("Prøv") + " " + engines[other(choice.model)].name);
    change.addEventListener("click", () => { choose(other(choice.model)); node.remove(); deliver(); });
    node.append(change);
  }
  return node;
}
function finish() {
  running = null;
  app.classList.remove("is-running");
  log.setAttribute("aria-busy", "false");
  find("send").setAttribute("aria-label", ("Send"));
  tools();
  moveWave();
}
// Unanswered questions in a row go as one, so the turns always alternate. A file goes only to a provider in its "to" list.
const turns = (model) => chat.messages.reduce((list, { role, text, files = [], to = [] }) => {
  const sent = to.includes(model) ? files.map(({ name, type, data }) => ({ name, type, data })) : [];
  if (list.at(-1)?.role === role) { list.at(-1).text += "\n\n" + text; list.at(-1).files.push(...sent); } else list.push({ role, text, files: sent });
  return list;
}, []);
/* The one way to the service. A file belongs with the provider the visitor sent it to: before a question goes to the
   other one, the visitor says whether the files go along. Nothing is sent while the question stands. */
function deliver(redo = false) {
  log.querySelector(".chat-hold")?.remove();
  const model = choice.model, back = other(model), off = (id) => radios.find((r) => r.value === id).disabled;
  const waiting = (chat.bare || []).includes(model) ? [] : chat.messages.filter((m) => m.files?.length && !(m.to ||= []).includes(model));
  const go = () => {
    if (redo) { chat.messages.pop(); log.querySelector(".chat-answer:last-of-type")?.remove(); }
    ask();
  };
  if (off(model)) { log.querySelector(".chat-tools")?.remove(); log.append(failure(("Modellen svarer ikke akkurat nå."), true)); log.scrollTop = log.scrollHeight; return; }
  if (!waiting.length) return go();
  log.querySelector(".chat-tools")?.remove();
  const node = make("div", { className: "chat-fail chat-hold", role: "alert", tabIndex: -1 }, make("p", {}, ("Samtalen har vedlegg som {maker} ikke har fått. Skal de sendes med?").replace("{maker}", engines[model].maker)));
  const button = (label, act) => { const b = make("button", { type: "button" }, label); b.addEventListener("click", () => { node.remove(); act(); }); node.append(b); };
  // Each answer acts for the provider it names, also when the model was changed while the question stood.
  button(("Send vedleggene til {maker}").replace("{maker}", engines[model].maker), () => { choose(model); for (const m of waiting) m.to.push(model); save(); go(); });
  button(("Fortsett uten vedleggene"), () => { choose(model); chat.bare = [...(chat.bare || []), model]; save(); go(); });
  if (!off(back)) button(("Bli hos {maker}").replace("{maker}", engines[back].maker), () => { choose(back); if (redo) tools(); else deliver(); });
  log.append(node);
  log.scrollTop = log.scrollHeight;
  // Focus rests on the question, not on a button, so a second Enter cannot answer it.
  node.focus({ preventScroll: true });
}

async function ask() {
  const control = running = new AbortController(), mine = chat, message = { role: "assistant", model: choice.model, level: choice.level, text: "", sources: [] };
  app.classList.add("is-running");
  log.setAttribute("aria-busy", "true");
  find("send").setAttribute("aria-label", ("Stopp svaret"));
  log.querySelector(".chat-tools")?.remove();
  const body = make("div", { className: "chat-body" }), look = make("p", { className: "chat-look" }, ("Tenker")), node = make("div", { className: "chat-answer is-live" }, badge(message), look, body);
  node.dataset.by = message.model;
  log.append(node);
  log.scrollTop = log.scrollHeight;
  status.textContent = "";
  status.classList.remove("is-quiet");
  moveWave();
  let drawn = 0, failed = null;
  // Follows the text until the answer fills the window, then stays so it can be read from its first line.
  const follow = (answer) => { log.scrollTop = Math.max(log.scrollTop, Math.min(log.scrollHeight, log.scrollTop + answer.getBoundingClientRect().top - log.getBoundingClientRect().top - 12)); };
  const draw = () => {
    drawn = 0;
    const near = log.scrollHeight - log.scrollTop - log.clientHeight < 90;
    // A table row shows when it is whole.
    body.replaceChildren(markdown(message.text.replace(/(^|\n)\|[^\n]*(\n[|\s:-]*)?$/, "")));
    if (near) follow(node);
  };
  const take = (event) => {
    if (event.type === "text") { message.text += event.text; now.kick = Math.min(1, now.kick + .3); look.hidden = true; drawn ||= requestAnimationFrame(draw); }
    if (event.type === "lookup") {
      if (event.source && !message.sources.some((s) => s.url === event.source.url)) message.sources.push(event.source);
      look.hidden = false;
      look.textContent = ("Slår opp:") + " " + (event.what || ("porteføljen"));
    }
    if (event.type === "error") failed = event.code;
  };
  try {
    const response = await fetch(service, { method: "POST", headers: { "Content-Type": "application/json" }, signal: control.signal,
      body: JSON.stringify({ model: message.model, level: message.level, language: english ? "en" : "nb", custom: choice.custom, messages: turns(message.model) }) });
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = "", ended = false;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (rest + value).split("\n");
      rest = lines.pop();
      for (const line of lines) if (line.trim()) { const event = JSON.parse(line); ended ||= event.type === "done"; take(event); }
    }
    if (rest.trim()) { const event = JSON.parse(rest); ended ||= event.type === "done"; take(event); }
    if (!ended) failed ||= "cut";
  } catch { if (!control.signal.aborted) failed = message.text ? "cut" : "offline"; }
  cancelAnimationFrame(drawn);
  const at = log.scrollTop;
  node.remove();
  if (message.text) { mine.messages.push(message); if (mine === chat) log.append(drawMessage(message)); }
  if (chats.includes(mine)) await stored("readwrite", (s) => s.put(mine));
  if (mine !== chat) return;
  if (failed) {
    const problems = { limit: ("Chatten har nådd dagens grense. Prøv igjen i morgen, eller skriv til vegard-haaland@outlook.com."), pace: ("Det kom mange spørsmål på kort tid. Vent et minutt og prøv igjen."), model: ("Modellen svarer ikke akkurat nå."), declined: ("Modellen ville ikke svare på dette. Prøv å formulere det annerledes."), long: ("Samtalen er blitt for lang. Start en ny samtale."), file: ("En av filene kan ikke leses. Bruk PDF, Word (.docx), bilde eller tekst."), files: ("En samtale kan ha opptil 10 filer. Start en ny samtale for å legge til flere."), size: ("Filene i samtalen blir for store. Grensen er 20 MB til sammen."), cut: ("Svaret ble avbrutt før det var ferdig.") };
    const text = problems[failed] || ("Får ikke kontakt med chatten. Prøv igjen om litt, eller skriv til vegard-haaland@outlook.com.");
    if (message.text) status.textContent = text;
    else log.append(failure(text, ["model", "declined"].includes(failed)));
  } else if (!control.signal.aborted) { status.textContent = ("Svaret er ferdig."); status.classList.add("is-quiet"); }
  else if (!message.text) log.append(failure(("Svaret ble stoppet.")));
  finish();
  log.scrollTop = message.text ? at : log.scrollHeight;
  if (message.text) follow(log.lastElementChild);
}

/* Composer */
const grow = () => { box.style.blockSize = "auto"; box.style.blockSize = Math.min(box.scrollHeight + 2, 190) + "px"; };
let awake = false, waking = null, starting = false;
// The first touch wakes the service and shows which models answer. Everyone who asks meanwhile waits for the same reply.
const wake = () => waking ||= (async () => {
  try {
    const response = await fetch(service + "/status");
    if (!response.ok) throw Error("status");
    const state = await response.json();
    Object.assign(limits, state.limits);
    for (const radio of radios) radio.disabled = !state.models[radio.value];
    // The visitor chooses the provider. A model that is away is said so, never swapped for the other one.
    if (!Object.values(state.models).some(Boolean)) status.textContent = ("Får ikke kontakt med chatten akkurat nå.");
    else if (!state.models[choice.model]) status.textContent = ("{model} svarer ikke akkurat nå. Velg {other} for å fortsette.").replace("{model}", engines[choice.model].name).replace("{other}", engines[other(choice.model)].name);
    awake = true;
  } catch { waking = null; status.textContent = ("Får ikke kontakt med chatten akkurat nå."); }
})();
box.addEventListener("focus", wake);
box.addEventListener("input", grow);
box.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.shiftKey && !event.isComposing && matchMedia("(pointer: fine)").matches) { event.preventDefault(); form.requestSubmit(); } });
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (running) { running.abort(); return; }
  if (starting) return;
  const text = box.value.trim() || (pending.length ? ("Hvor godt passer Vegard til denne stillingen?") : "");
  if (!text) { box.focus(); return; }
  // Files are tied to the provider named beside them when they were sent.
  const mine = chat, message = { role: "user", text, files: pending, ...(pending.length ? { to: [choice.model] } : {}) };
  log.querySelector(".chat-fail")?.remove();
  log.querySelector(".chat-tools")?.remove();
  chat.messages.push(message);
  chat.title ||= text.replace(/\s+/g, " ").slice(0, 60);
  log.append(drawMessage(message));
  app.classList.remove("is-empty");
  box.value = ""; pending = [];
  grow(); drawTray(); save();
  app.scrollIntoView({ block: "nearest", behavior: still.matches ? "auto" : "smooth" });
  if (!awake) { starting = true; status.textContent = ("Tenker"); await wake(); starting = false; }
  if (mine === chat) deliver();
});
for (const start of app.querySelectorAll("[data-start]")) start.addEventListener("click", () => {
  wake();
  if (start.dataset.start === "file") { picker.click(); return; }
  box.value = start.textContent.trim();
  form.requestSubmit();
});

app.hidden = false;
// A link can bring a question along. It waits in the field until the visitor sends it.
box.value = (new URLSearchParams(location.search).get("q") || "").slice(0, 500);
// A narrow composer gets the short hint, also after the window is resized or turned.
const hint = box.placeholder, fit = () => { box.placeholder = app.clientWidth < 560 ? ("Skriv et spørsmål") : hint; };
addEventListener("resize", fit);
fit();
const wanted = choice.current;
Object.assign(now, goal());
drawChoice();
show(null);
if (box.value) { grow(); box.focus(); }
stored("readonly", (s) => s.getAll()).then((list) => {
  chats = (list || []).sort((a, b) => b.updated - a.updated);
  const match = chats.find((c) => c.id === wanted);
  if (match && !chat.messages.length && !box.value) show(match); else drawList();
});
})();
