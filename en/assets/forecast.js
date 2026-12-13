/*Synthetic forecast time fence and parity gate ladder.*/ (function (root) {
"use strict";
function create(copy, fmt) {
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
  const STAYS = [
    [1, -100, 30], [4, -90, -50], [2, -80, -10], [3, -50, 40], [5, -20, 40], [4, 16, 96], [2, 30, 150], [1, 60, 120], [3, 62, 212],
    [5, 76, 124], [4, 124, 224], [1, 164, 260], [5, 174, 304], [2, 176, 220], [4, 264, 320], [1, 280, 330], [2, 280, 370], [3, 282, 342],
    [4, 340, 400], [5, 348, 388], [3, 372, 436], [1, 382, 492], [2, 386, 466], [1, 510, 543], [1, 631, 701], [2, 641, 691], [3, 671, 801],
    [4, 701, 791], [1, 721, 831], [2, 735, 855], [5, 751, 811], [4, 807, 867], [3, 827, 897], [5, 841, 941], [1, 867, 957], [2, 873, 973],
    [4, 907, 1057], [3, 947, 1057], [5, 969, 1089], [1, 981, 1141], [2, 1003, 1143],
  ];
  const SHIFTS = { dag: [7, 15] };
  const H = 24, FIRST = 2, LAST = 44, GAP = 9, LAG = 14;
  const HOLIDAYS = ["2025-12-25", "2025-12-26", "2026-01-01"];
  const iso = (d) => new Date(Date.UTC(2025, 11, 1 + d)).toISOString().slice(0, 10);
  const DATES = Array.from({ length: 15 }, (_, j) => iso(16 + j));
  const TIME_DEFAULTS = Object.freeze({ dato: "2025-12-31", forsinkelse: 2, skift: "dag", uregel: false, visSenere: false });
  const inShift = ([, s, e], d, shift) => {
    const s0 = d * H + SHIFTS[shift][0], s1 = d * H + SHIFTS[shift][1];
    return s === e ? s0 <= s && s < s1 : s < s1 && e > s0;
  };
  const STATUSES = ["observed", "confirmed_zero", "missing_unknown", "not_yet_available", "future"];

  function timeModel(state = {}) {
    const raw = { ...TIME_DEFAULTS, ...state };
    const dato = DATES.includes(raw.dato) ? raw.dato : TIME_DEFAULTS.dato;
    const lagNum = Number(raw.forsinkelse);
    const forsinkelse = Number.isFinite(lagNum) ? Math.min(7, Math.max(0, Math.round(lagNum))) : TIME_DEFAULTS.forsinkelse;
    const skift = Object.prototype.hasOwnProperty.call(SHIFTS, raw.skift) ? raw.skift : TIME_DEFAULTS.skift;
    const uregel = raw.uregel === true || raw.uregel === "1";
    const visSenere = raw.visSenere === true || raw.visSenere === "1";
    const st = { dato, forsinkelse, skift, uregel, visSenere };
    const anchor = 16 + DATES.indexOf(dato);
    const cutoff = anchor - forsinkelse;
    const t = (anchor + 1) * H - 1 / 60;
    const days = [];
    for (let d = FIRST; d <= LAST; d++) {
      const n = STAYS.filter((x) => inShift(x, d, skift)).length;
      const status = d > anchor
        ? "future"
        : d > cutoff
          ? "not_yet_available"
          : d === GAP
            ? "missing_unknown"
            : n ? "observed" : "confirmed_zero";
      const value = status === "observed" || status === "confirmed_zero" ? n : null;
      days.push({ d, date: iso(d), n, status, value });
    }
    const stays = STAYS.map(([bed, s, e]) => ({ bed, s, e, state: s > t ? "later" : e > t ? "open" : "closed" }));
    const at = (d) => days[d - FIRST];
    const lagDay = at(anchor - LAG);
    const targetDay = at(anchor + LAG);
    return {
      st,
      ok: !uregel,
      anchor,
      cutoff,
      t,
      days,
      stays,
      lag: lagDay,
      target: { ...targetDay, actual: targetDay.n },
      weekday: new Date(targetDay.date + "T00:00:00Z").getUTCDay() || 7,
      holiday: HOLIDAYS.includes(targetDay.date),
      counts: Object.fromEntries(STATUSES.map((s) => [s, days.filter((x) => x.status === s).length])),
    };
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const fdate = (date) => fill(("{d}.{m}.{y}"), { d: +date.slice(8), m: date.slice(5, 7), y: date.slice(0, 4) });
  const fdm = (date) => fill(("{d}.{m}"), { d: +date.slice(8), m: +date.slice(5, 7) });
  const clock = (h) => fdate(iso(Math.floor(h / H))) + " " + String(h - Math.floor(h / H) * H).padStart(2, "0") + ":00";
  const decLong = (date) => fill(("{d} December 2025"), { d: +date.slice(8) });
  // The plot starts 8 px in; the bed and census labels sit in a column of their own outside the scroll box.
  const X0 = 8, W = 16, VB_W = X0 + (LAST - FIRST + 1) * W + 8, VB_H = 212, n1 = (v) => Math.round(v * 10) / 10;
  const x = (h) => n1(X0 + (h / H - FIRST) * W);
  const svgText = (px, py, s, cls = "", anchor = "") =>
    '<text x="' + px + '" y="' + py + '"' + (cls ? ' class="' + cls + '"' : "") + (anchor ? ' text-anchor="' + anchor + '"' : "") + ">" + esc(s) + "</text>";

  function formulaText(r) {
    const lagLabel = fill(r.st.forsinkelse === 1 ? ("1 day") : ("{n} days"), { n: r.st.forsinkelse });
    return "label_cutoff = " + fdm(iso(r.anchor)) + " \u2212 " + lagLabel + " = " + fdm(iso(r.cutoff));
  }

  function timeSvgInner(r) {
    const lo = FIRST * H, hi = (LAST + 1) * H, clip = (h) => Math.min(hi, Math.max(lo, h));
    const tX = x(r.t), cutX = x((r.cutoff + 1) * H);
    let svg = '<defs><pattern id="prognose-skravur" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="hatch-line" x1="0" y1="0" x2="0" y2="5"/></pattern></defs>';
    if (r.cutoff < r.anchor) {
      svg += '<rect class="band" x="' + cutX + '" y="22" width="' + n1((r.anchor - r.cutoff) * W) + '" height="134"/>';
    }
    for (const s of r.stays) {
      if (s.e <= lo || s.s >= hi) continue;
      const y = 27 + (s.bed - 1) * 18;
      if (s.state === "closed") {
        const tip = fill(("Bed {b}: completed stay, {a} to {e}."), { b: s.bed, a: clock(s.s), e: clock(s.e) });
        svg += '<rect class="stay" x="' + x(clip(s.s)) + '" y="' + y + '" width="' + n1(Math.max(2, x(clip(s.e)) - x(clip(s.s)))) +
          '" height="10" rx="2" tabindex="-1" role="img" aria-label="' + esc(tip) + '" data-tip="' + esc(tip) + '"/>';
      } else if (s.state === "open") {
        const tipOpen = r.st.visSenere
          ? fill(("Bed {b}: in progress at forecast time since {a}. Later recorded discharge: {e}."), { b: s.bed, a: clock(s.s), e: clock(s.e) })
          : fill(("Bed {b}: stay in progress since {a}. End date unknown as of {t} at 23:59."), { b: s.bed, a: clock(s.s), t: fdate(iso(r.anchor)) });
        svg += '<rect class="stay stay-open" x="' + x(clip(s.s)) + '" y="' + y + '" width="' + n1(Math.max(2, tX - x(clip(s.s)))) +
          '" height="10" rx="2" tabindex="-1" role="img" aria-label="' + esc(tipOpen) + '" data-tip="' + esc(tipOpen) + '"/>' +
          '<line class="stay-cap" x1="' + tX + '" y1="' + y + '" x2="' + tX + '" y2="' + (y + 10) + '"/>';
        if (r.st.visSenere) {
          svg += '<rect class="stay-rest" x="' + tX + '" y="' + y + '" width="' + n1(Math.max(2, x(clip(s.e)) - tX)) +
            '" height="10" rx="2" data-tip="' + esc(tipOpen) + '"/>';
        }
      } else if (r.st.visSenere) {
        const tipLater = fill(("Bed {b}: stay starting after the forecast date ({a} to {e}, shown retrospectively)."), { b: s.bed, a: clock(s.s), e: clock(s.e) });
        svg += '<rect class="stay-later" x="' + x(clip(s.s)) + '" y="' + y + '" width="' + n1(Math.max(2, x(clip(s.e)) - x(clip(s.s)))) +
          '" height="10" rx="2" tabindex="-1" role="img" aria-label="' + esc(tipLater) + '" data-tip="' + esc(tipLater) + '"/>';
      }
    }
    const shiftLabel = ({"dag":"day 07 to 15"})[r.st.skift];
    for (const day of r.days) {
      const cx = x(day.d * H);
      const pickable = day.d >= 16 && day.d <= 30;
      const selected = day.d === r.anchor;
      let cellTxt = "";
      let tip = "";
      if (day.status === "observed" || day.status === "confirmed_zero") {
        cellTxt = String(day.value);
        tip = fill(("{d} ({s}): {v} stays ({st})."), { d: fdate(day.date), s: shiftLabel, v: day.value, st: ({"observed":"observed","confirmed_zero":"confirmed zero","missing_unknown":"missing","not_yet_available":"not yet complete","future":"after the forecast date"})[day.status] });
      } else if (day.status === "missing_unknown") {
        cellTxt = "?";
        tip = fill(("{d} ({s}): missing logistics extract (not 0)."), { d: fdate(day.date), s: shiftLabel });
      } else if (day.status === "not_yet_available") {
        cellTxt = r.st.visSenere ? String(day.n) : "\u2026";
        tip = r.st.visSenere
          ? fill(("{d} ({s}): {st}. Recorded later retrospectively: {v} stays."), { d: fdate(day.date), s: shiftLabel, st: ({"observed":"observed","confirmed_zero":"confirmed zero","missing_unknown":"missing","not_yet_available":"not yet complete","future":"after the forecast date"})[day.status], v: day.n })
          : fill(("{d} ({s}): {st}. Not available on the forecast date."), { d: fdate(day.date), s: shiftLabel, st: ({"observed":"observed","confirmed_zero":"confirmed zero","missing_unknown":"missing","not_yet_available":"not yet complete","future":"after the forecast date"})[day.status] });
      } else {
        cellTxt = r.st.visSenere ? String(day.n) : "";
        tip = r.st.visSenere
          ? fill(("{d} ({s}): {st}. Recorded later retrospectively: {v} stays."), { d: fdate(day.date), s: shiftLabel, st: ({"observed":"observed","confirmed_zero":"confirmed zero","missing_unknown":"missing","not_yet_available":"not yet complete","future":"after the forecast date"})[day.status], v: day.n })
          : fill(("{d} ({s}): {st}. Not available on the forecast date."), { d: fdate(day.date), s: shiftLabel, st: ({"observed":"observed","confirmed_zero":"confirmed zero","missing_unknown":"missing","not_yet_available":"not yet complete","future":"after the forecast date"})[day.status] });
      }
      const cls = "cell " + day.status + (pickable ? " is-pickable" : "") + (selected ? " is-anchor" : "");
      const attrs = pickable ? ' data-pick-date="' + day.date + '"' : "";
      svg += '<g class="cell-group" tabindex="-1" role="img"' + attrs + ' aria-label="' + esc(tip) + '" data-tip="' + esc(tip) + '">' +
        '<rect class="' + cls + '" x="' + cx + '" y="132" width="15" height="22" rx="1.5"/>' +
        (cellTxt ? svgText(cx + 7.5, 147, cellTxt, "cell-txt" + (day.status === "future" || day.status === "not_yet_available" ? " muted" : ""), "middle") : "") +
        "</g>";
    }
    svg += '<line class="cut" x1="' + cutX + '" y1="20" x2="' + cutX + '" y2="158"/>' +
      '<line class="now" x1="' + tX + '" y1="20" x2="' + tX + '" y2="158"/>';
    if (r.cutoff === r.anchor) {
      svg += svgText(tX, 14, "label_cutoff = t", "strong", "middle");
    } else {
      svg += svgText(cutX - 4, 14, "label_cutoff", "strong", "end") + svgText(tX + 4, 14, ("t (23:59)"), "strong");
    }
    // A visible grip in the gap between the beds and the census strip shows that t can be dragged.
    svg += '<g class="t-grip" aria-hidden="true"><rect x="' + n1(tX - 6) + '" y="113" width="12" height="16" rx="3"/>' +
      '<path d="M' + n1(tX - 2) + " 117v8M" + n1(tX + 2) + ' 117v8"/></g>';
    svg += '<rect class="t-handle" data-t-handle x="' + n1(tX - 7) + '" y="20" width="14" height="110" tabindex="0" role="slider" aria-label="' +
      esc(("Move the forecast date")) + '" aria-valuemin="0" aria-valuemax="14" aria-valuenow="' + (r.anchor - 16) + '" aria-valuetext="' +
      esc(decLong(r.st.dato)) + '" data-tip="' + esc(("Drag or use arrow keys to move the forecast date (17 to 31 December 2025).")) + '"/>';
    // Near either edge a tick's label lines up with the outer side of its cell instead of centring on it.
    const tick = (d, label) => '<path class="tick" d="M' + n1(x(d * H) + 7.5) + ' 160 l-5 7 h10 z"/>' +
      (d <= FIRST + 2 ? svgText(x(d * H), 181, label, "tick-txt")
        : d >= LAST - 2 ? svgText(x(d * H) + 15, 181, label, "tick-txt", "end")
        : svgText(n1(x(d * H) + 7.5), 181, label, "tick-txt", "middle"));
    svg += tick(r.lag.d, ("14 days prior")) + tick(r.target.d, ("target"));
    for (let d = 7; d <= LAST; d += 7) svg += svgText(n1(x(d * H) + 7.5), 202, fdm(iso(d)), "muted axis-txt", "middle");
    return svg;
  }

  function timeMarkup(r) {
    const open = r.stays.filter((s) => s.state === "open").length;
    const later = r.stays.filter((s) => s.state === "later").length;
    const status = fill(("Forecast date {a} at 23:59. Last complete target date (label_cutoff): {c}. Stays still in progress at that time: {o}. Stays starting later: {l}."), {
      a: fdate(iso(r.anchor)),
      c: fdate(iso(r.cutoff)),
      o: open,
      l: later,
    });
    const shift = ({"dag":"day 07 to 15"})[r.st.skift];
    const fact = (term, value) => "<div><dt>" + term + "</dt><dd>" + value + "</dd></div>";
    const lagVal = r.lag.value === null ? ("Missing (no logistics extract)") : String(r.lag.value);
    const targetVal = r.st.visSenere
      ? fill(("unknown on the forecast date (recorded later: {n})"), { n: r.target.actual })
      : ("not yet known");
    const row = r.ok
      ? '<dl class="model-row">' +
        fact(("Forecast date"), fdate(iso(r.anchor))) +
        fact(fill(("Census 14 days prior ({s}, {d})"), { s: shift, d: fdate(r.lag.date) }), lagVal) +
        fact(esc(("Target weekday")) + ' <span class="source-note"><code>target_ukedag</code></span>', r.weekday + " (" + (["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"])[r.weekday - 1] + ")") +
        fact(esc(("Target holiday")) + ' <span class="source-note"><code>target_helligdag</code></span>', r.holiday ? ("1 (yes)") : ("0 (no)")) +
        fact(fill(("Target 14 days ahead ({s}, {d})"), { s: shift, d: fdate(r.target.date) }), targetVal) +
        "</dl>"
      : '<div class="demo-error" role="alert"><p>' + ("The run stops (UndeclaredFeatureAvailability). The variable overlap_hours_in_shift is only known in the same shift as the target and has no declared availability rule. A variable without a rule cannot reach a model.") + "</p></div>";
    const legend = '<ul class="legend time-legend">' +
      '<li><span class="swatch stay-closed" aria-hidden="true"></span>' + ("Completed stay") + "</li>" +
      '<li><span class="swatch stay-open" aria-hidden="true"></span>' + ("In progress at t (end unknown)") + "</li>" +
      '<li><span class="swatch stay-miss" aria-hidden="true"></span>' + ("Missing extract (?)") + "</li>" +
      '<li><span class="swatch stay-nya" aria-hidden="true"></span>' + ("Not yet complete") + "</li>" +
      (r.st.visSenere ? '<li><span class="swatch stay-later" aria-hidden="true"></span>' + ("Recorded later (retrospective)") + "</li>" : "") +
      "</ul>";
    // The title is the summary of the disclosure around this table (build.mjs), so it stays readable when the table scrolls sideways.
    const milestones = '<div class="table-scroll" tabindex="0" role="region" aria-labelledby="prognose-belegg-tittel">' +
      '<table id="table-prognose-belegg" aria-labelledby="prognose-belegg-tittel"><thead><tr>' +
      '<th scope="col">' + esc(("Date")) + '</th><th scope="col">' + esc(("Census")) + '</th><th scope="col">' + esc(("Status")) + "</th></tr></thead><tbody>" +
      [
        [fdate("2025-12-10"), ("Missing (no logistics extract)"), ("missing logistics extract (not replaced with 0)")],
        [fdate("2025-12-17"), "4", ("observed (14 days before the forecast date)")],
        [("24 to 26.12.2025"), "0", ("confirmed zero (unit was closed)")],
        [fdate("2025-12-29"), String(r.days[28 - FIRST].n), ("last complete target date (label_cutoff)")],
        [fdate("2025-12-31"), ("not complete"), ("forecast date at 23:59 (4 stays in progress)")],
        [fdate("2026-01-14"), ("not yet known"), ("target 14 days ahead (after the forecast date)")],
      ].map(([d, v, st]) => '<tr><th scope="row">' + esc(d) + "</th><td>" + esc(v) + "</td><td>" + esc(st) + "</td></tr>").join("") +
      "</tbody></table></div>";
    return { status, formula: formulaText(r), row, legend, milestones, svgInner: timeSvgInner(r) };
  }

  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const MODES = ["ingen", "float32"];
  const SCENARIOS = ["likt", "endret", "manglende", "duplikat", "ensidig-mangler", "bare-mangler", "float32"];
  function compare(left, right, mode = "ingen") {
    const res = { ok: false, gate: 1, status: ("Cannot be compared"), detail: "", matched: 0, unmatched: 0, duplicates: 0, missing: 0, comparable: 0, maxDelta: null };
    if (!MODES.includes(mode)) return { ...res, detail: ("Unknown normalisation.") };
    if (!Array.isArray(left) || !Array.isArray(right) || !left.length || !right.length) return { ...res, detail: ("Both datasets must have rows.") };
    const maps = [];
    for (const rows of [left, right]) {
      const map = new Map();
      for (const row of rows) {
        if (!row || typeof row !== "object" || Array.isArray(row) || !own(row, "id") || typeof row.id !== "string" || !row.id.trim() || row.id !== row.id.trim())
          return { ...res, blank: true, detail: ("Each row needs a visible key without surrounding whitespace.") };
        if (!own(row, "value") || (row.value !== null && (typeof row.value !== "number" || !Number.isFinite(row.value))))
          return { ...res, detail: ("Values must be finite numbers or an explicit null.") };
        if (map.has(row.id)) res.duplicates++;
        map.set(row.id, row.value);
      }
      maps.push(map);
    }
    const [a, b] = maps;
    res.matched = [...a.keys()].filter((k) => b.has(k)).length;
    res.unmatched = [...a.keys()].filter((k) => !b.has(k)).length + [...b.keys()].filter((k) => !a.has(k)).length;
    if (res.duplicates || res.unmatched)
      return { ...res, gate: res.duplicates ? 1 : 2, status: ("Key mismatch"), detail: ("Duplicates and differing key sets stop the check.") };
    let max = 0;
    for (const [id, x0] of a) {
      const y0 = b.get(id);
      if (x0 === null || y0 === null) {
        if (x0 !== y0) return { ...res, gate: 3, status: ("Missing value"), detail: ("A missing value and a stated value cannot be treated as equal.") };
        res.missing++;
        continue;
      }
      const xv = mode === "float32" ? Math.fround(x0) : x0, yv = mode === "float32" ? Math.fround(y0) : y0;
      if (!Number.isFinite(xv) || !Number.isFinite(yv)) return { ...res, gate: 4, detail: ("Normalisation gave a non-finite number.") };
      const delta = Math.abs(xv - yv);
      if (!Number.isFinite(delta)) return { ...res, gate: 4, detail: ("The numerical difference is not finite.") };
      max = Math.max(max, delta);
      res.comparable++;
    }
    if (!res.comparable) return { ...res, gate: 4, detail: ("No numbers to compare.") };
    return {
      ...res,
      ok: max === 0,
      gate: max === 0 ? 0 : 4,
      maxDelta: max,
      status: max === 0 ? ("The test pair matches") : ("Numerical difference"),
      detail: mode === "float32" ? ("Compared after float32 normalisation.") : ("Compared without normalisation."),
    };
  }

  const LADDER_DEFAULTS = Object.freeze({ scenario: "likt", normalisering: "ingen" });
  function ladder(state = {}) {
    const raw = { ...LADDER_DEFAULTS, ...state };
    const scenario = SCENARIOS.includes(raw.scenario) || raw.scenario === "blank" ? raw.scenario : LADDER_DEFAULTS.scenario;
    const normalisering = MODES.includes(raw.normalisering) ? raw.normalisering : LADDER_DEFAULTS.normalisering;
    const st = { scenario, normalisering };
    const left = [{ id: "SYN-1", value: 12.5 }, { id: "SYN-2", value: 20 }, { id: "SYN-3", value: 7.25 }];
    const right = left.map((r) => ({ ...r }));
    if (scenario === "endret") right[1].value++;
    if (scenario === "manglende") right.pop();
    if (scenario === "duplikat") right.push({ ...right[0] });
    if (scenario === "blank") right[0].id = "";
    if (scenario === "ensidig-mangler") right[2].value = null;
    if (scenario === "bare-mangler") for (const r of [...left, ...right]) r.value = null;
    if (scenario === "float32") {
      left[0].value = 1.00000001;
      right[0].value = 1.00000002;
    }
    const cmp = compare(left, right, normalisering);
    const f = normalisering === "float32" ? Math.fround : (v) => v;
    const rows = cmp.gate === 4 || cmp.gate === 0
      ? left.map((r) => {
        const v = right.find((n) => n.id === r.id).value;
        return [r.id, r.value, v, r.value === null ? null : f(v) - f(r.value)];
      })
      : [];
    return { st, left, right, cmp, rows };
  }

  function ladderMarkup(r) {
    const c = r.cmp, stop = c.gate;
    const details = [
      stop === 1 ? (c.blank ? ("A key is blank or has whitespace. The check stops.") : fill(("{n} duplicate key. The check stops."), { n: c.duplicates })) : fill(("{a} and {b} valid, unique rows."), { a: r.left.length, b: r.right.length }),
      stop === 2 ? fill(("{n} key exists on only one side. The check stops."), { n: c.unmatched }) : fill(("All {n} keys exist on both sides."), { n: c.matched }),
      stop === 3 ? ("One side has a missing value where the other has a number. The check stops.") : c.missing ? fill(("{n} row pairs are missing on both sides."), { n: c.missing }) : ("No missing values."),
      stop === 4 ? (c.comparable ? fill(("Largest numerical difference: {v}."), { v: fmt(c.maxDelta, 8) }) : ("No numbers to compare.")) : fill(("All {n} numeric pairs match."), { n: c.comparable }),
    ];
    const titles = [("1. Valid and unique keys"), ("2. Matching key sets on both sides"), ("3. Agreement on missing values"), r.st.normalisering === "float32" ? ("4. Numerical difference (after float32)") : ("4. Numerical difference (exact)")];
    const steps = titles.map((title, i) => {
      const state = !stop || i + 1 < stop ? "pass" : i + 1 === stop ? "stop" : "idle";
      return '<li class="gate ' + state + '"><span class="gate-state">' + ({"pass":"passed","stop":"stop","idle":"not run"})[state] + "</span><strong>" + title + "</strong>" +
        (state === "idle" ? "" : "<span>" + details[i] + "</span>") + "</li>";
    }).join("");
    const numVal = (v) => (v === null ? ("Missing") : fmt(v, 8));
    const tableHtml = r.rows.length
      ? '<div class="table-scroll" tabindex="0" role="region" aria-label="' + esc(("Comparison of a test pair")) + '"><table id="table-prognose"><caption>' +
        esc(("Comparison of a test pair")) + "</caption><thead><tr><th>" + esc(("Key")) + '</th><th class="number">' + esc(("Reference (raw)")) +
        '</th><th class="number">' + esc(("Candidate (raw)")) + '</th><th class="number">' +
        esc(r.st.normalisering === "float32" ? ("Difference after float32") : ("Difference")) + "</th></tr></thead><tbody>" +
        r.rows.map(([id, a, b, d]) => '<tr><th scope="row">' + esc(id) + '</th><td class="number">' + esc(numVal(a)) +
          '</td><td class="number">' + esc(numVal(b)) + '</td><td class="number">' + esc(numVal(d)) + "</td></tr>").join("") +
        "</tbody></table></div>"
      : "";
    return { status: stop ? fill(("The check stops at step {n}."), { n: stop }) : ("All four checks passed."), out: '<ol class="gate-ladder">' + steps + "</ol>" + tableHtml };
  }

  function mountTime(section) {
    const panel = section.querySelector("[data-time-panel]");
    const range = panel.querySelector("input[type=range]");
    const vizSlot = section.querySelector("[data-time-viz]");
    const out = (name) => section.querySelector('[data-time-out="' + name + '"]');
    let st = { ...TIME_DEFAULTS };
    // Opened from the front-page check: start with the same fault switched on and arrive at its stop message.
    if (root.R8Arrive(() => section.querySelector(".demo-error"), section.querySelector("[data-time-toggle]"))) st.uregel = true;
    // grab: how far from the handle's centre the drag started, so a touch on the wide hit area does not jump a day.
    let dragging = false, grab = 0;

    vizSlot.innerHTML =
      '<div class="chart-frame time-frame" data-tip-frame>' +
      '<svg class="figure-svg time-labels" width="44" height="' + VB_H + '" viewBox="0 0 44 ' + VB_H + '" aria-hidden="true">' +
      [1, 2, 3, 4, 5].map((bed) => svgText(0, 36 + (bed - 1) * 18, fill(("Bed {n}"), { n: bed }), "row-label")).join("") + svgText(0, 147, ("Census"), "row-label") + "</svg>" +
      '<div class="figure-scroll" tabindex="0" role="region" aria-label="' + esc(("Timeline of stays across five beds and shift census from 3 December 2025 to 14 January 2026")) + '">' +
      '<svg class="figure-svg time-svg" width="' + VB_W + '" height="' + VB_H + '" viewBox="0 0 ' + VB_W + " " + VB_H + '" role="img" aria-label="' + esc(("Timeline of stays across five beds and shift census from 3 December 2025 to 14 January 2026")) + '"></svg>' +
      '</div><div class="chart-tooltip" role="tooltip" data-tip-box hidden></div></div>' +
      '<div data-time-legend></div><p class="figure-note chart-caption">' + esc(("Five beds, 14-day horizon and census counted as distinct overlapping stays in the shift.")) + "</p>";
    const frame = vizSlot.querySelector("[data-tip-frame]");
    const scroller = vizSlot.querySelector(".figure-scroll");
    const svg = vizSlot.querySelector("svg.time-svg");
    const legendBox = vizSlot.querySelector("[data-time-legend]");
    if (root.R8Tip) root.R8Tip.attach(frame);
    // On a narrow screen the plot scrolls: t stays in view, clear of the edge fades, unless a finger is dragging it. It
    // comes back about two thirds across, nudged by up to 24 px so neither edge cuts a date on the axis in half.
    const keepT = (t = timeModel(st).t) => {
      const tx = x(t), view = scroller.clientWidth;
      if (dragging || (tx >= scroller.scrollLeft + 40 && tx <= scroller.scrollLeft + view - 40)) return;
      const dates = [...svg.querySelectorAll("text.axis-txt")].map((el) => el.getBBox());
      const cuts = (s) => dates.some((b) => [s, s + view].some((e) => b.x < e && e < b.x + b.width));
      const s0 = Math.max(0, Math.round(tx - view * 0.65));
      const max = scroller.scrollWidth - view;
      scroller.scrollLeft = [...Array(25).keys()].flatMap((i) => [s0 - i, s0 + i]).find((s) => s >= 0 && s <= max && !cuts(s)) ?? s0;
    };
    root.R8Fit(scroller, () => keepT());

    const render = (restoreFocus) => {
      const r = timeModel(st);
      const m = timeMarkup(r);
      svg.classList.toggle("is-dragging", dragging);
      svg.innerHTML = m.svgInner;
      keepT(r.t);
      legendBox.innerHTML = m.legend;
      out("row").innerHTML = m.row;
      out("status").textContent = m.status;
      out("date").textContent = fdate(r.st.dato);
      const fEl = out("formula");
      if (fEl) fEl.textContent = m.formula;
      range.value = String(DATES.indexOf(r.st.dato));
      range.setAttribute("aria-valuetext", decLong(r.st.dato));
      const lagOut = section.querySelector("#ut-forsinkelse");
      if (lagOut) lagOut.textContent = fill(r.st.forsinkelse === 1 ? ("1 day") : ("{n} days"), { n: r.st.forsinkelse });
      for (const b of panel.querySelectorAll("[data-step]")) {
        const step = Number(b.dataset.step);
        b.disabled = (step < 0 && r.st.forsinkelse <= 0) || (step > 0 && r.st.forsinkelse >= 7);
      }
      const uBtn = panel.querySelector("[data-time-toggle]");
      if (uBtn) uBtn.setAttribute("aria-pressed", String(r.st.uregel));
      const revBtn = panel.querySelector("[data-time-reveal]");
      if (revBtn) revBtn.setAttribute("aria-pressed", String(r.st.visSenere));
      if (restoreFocus === "handle") svg.querySelector("[data-t-handle]")?.focus({ preventScroll: true });
      else if (restoreFocus && restoreFocus.startsWith("date:")) svg.querySelector('[data-pick-date="' + restoreFocus.slice(5) + '"]')?.focus({ preventScroll: true });
    };

    const setDateByClientX = (clientX) => {
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const svgX = ((clientX - rect.left) / rect.width) * VB_W;
      const dayFloat = (svgX - X0) / W + FIRST - 1;
      const idx = Math.min(14, Math.max(0, Math.round(dayFloat - 16)));
      if (DATES[idx] !== st.dato) {
        st.dato = DATES[idx];
        render(null);
      }
    };

    svg.addEventListener("pointerdown", (event) => {
      const handle = event.target.closest("[data-t-handle]");
      if (!handle) return;
      event.preventDefault();
      root.R8Tip?.hide();
      dragging = true;
      const box = handle.getBoundingClientRect();
      grab = event.clientX - (box.left + box.width / 2);
      svg.setPointerCapture(event.pointerId);
    });
    // Chromium ignores touch-action on an SVG rect, so a finger on the handle would pan the scroll box instead.
    svg.addEventListener("touchstart", (event) => {
      if (event.target.closest("[data-t-handle]")) event.preventDefault();
    }, { passive: false });
    svg.addEventListener("pointermove", (event) => {
      if (dragging) setDateByClientX(event.clientX - grab);
    });
    // A handle let go near an edge comes back clear of the fade.
    const stopDrag = () => {
      if (!dragging) return;
      dragging = false;
      svg.classList.remove("is-dragging");
      keepT();
    };
    svg.addEventListener("pointerup", stopDrag);
    svg.addEventListener("pointercancel", stopDrag);

    svg.addEventListener("click", (event) => {
      const cell = event.target.closest("[data-pick-date]");
      if (!cell) return;
      st.dato = cell.getAttribute("data-pick-date");
      render("date:" + st.dato);
    });
    svg.addEventListener("keydown", (event) => {
      if (event.target.closest("[data-t-handle]")) {
        const cur = DATES.indexOf(st.dato);
        let next = cur;
        if (event.key === "ArrowLeft") next = Math.max(0, cur - 1);
        else if (event.key === "ArrowRight") next = Math.min(14, cur + 1);
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = 14;
        else return;
        event.preventDefault();
        st.dato = DATES[next];
        render("handle");
      }
    });

    range.addEventListener("input", () => {
      st.dato = DATES[Number(range.value)] || TIME_DEFAULTS.dato;
      render(null);
    });
    panel.addEventListener("click", (event) => {
      const b = event.target.closest("button");
      if (!b) return;
      if (b.dataset.step) st.forsinkelse = Math.min(7, Math.max(0, st.forsinkelse + Number(b.dataset.step)));
      else if (b.hasAttribute("data-time-toggle")) st.uregel = !st.uregel;
      else if (b.hasAttribute("data-time-reveal")) st.visSenere = !st.visSenere;
      else if (b.hasAttribute("data-time-reset")) st = { ...TIME_DEFAULTS };
      else return;
      render(null);
    });

    panel.hidden = false;
    render(null);
    keepT();
  }

  function mountLadder(section) {
    const panel = section.querySelector("[data-ladder-panel]");
    const out = section.querySelector("[data-ladder-out]");
    const status = section.querySelector("[data-ladder-status]");
    let st = { ...LADDER_DEFAULTS };
    const render = () => {
      const m = ladderMarkup(ladder(st));
      out.innerHTML = m.out;
      status.textContent = m.status;
      for (const b of panel.querySelectorAll("[data-scenario]")) b.setAttribute("aria-pressed", String(b.dataset.scenario === st.scenario));
      const flt = panel.querySelector("[data-float]");
      if (flt) flt.setAttribute("aria-pressed", String(st.normalisering === "float32"));
    };
    panel.addEventListener("click", (event) => {
      const b = event.target.closest("button");
      if (!b) return;
      if (b.dataset.scenario) st.scenario = b.dataset.scenario;
      else if (b.hasAttribute("data-float")) st.normalisering = st.normalisering === "float32" ? "ingen" : "float32";
      else if (b.hasAttribute("data-ladder-reset")) st = { ...LADDER_DEFAULTS };
      else return;
      render();
    });
    panel.hidden = false;
    render();
  }

  return {
    TIME_DEFAULTS, DATES, SHIFTS, STAYS, inShift, timeModel, timeMarkup,
    LADDER_DEFAULTS, SCENARIOS, compare, ladder, ladderMarkup, mountTime, mountLadder,
  };
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = create(require("../runtime-copy.cjs").nb.forecast, require("./fmt.js").fmt);
  module.exports.create = create;
} else {
  root.R8Forecast = create({}, root.R8Fmt);
  const time = document.querySelector("[data-time]");
  const checks = document.querySelector("[data-ladder]");
  if (time) root.R8Forecast.mountTime(time);
  if (checks) root.R8Forecast.mountLadder(checks);
}
})(typeof window !== "undefined" ? window : globalThis);
