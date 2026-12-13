/*Synthetic budget cycle.*/ (function (root) {
"use strict";
function create(copy, fmt) {
  // Budget cycle with fictitious figures: a central file is distributed to one sheet per cost centre, the sheets
  // take edits and a wage formula, and the result is written back as flat export rows. Kroner and tenths of an
  // FTE are integers throughout, so source plus edits, the sheets and the export add up to the same krone.
  const CYCLE = [
    { id: "SYN-A", avg: 812, f: 120, d: 1400, o: 310, p: 220 },
    { id: "SYN-B", avg: 768, f: 80, d: 960, o: 150, p: 180 },
    { id: "SYN-C", avg: 845, f: 40, d: 410, o: 95, p: 0 },
  ];
  const CYCLE_DEFAULTS = Object.freeze({ s1f: 12, s1d: 1450, s2f: 8.5, s2d: 960, s3f: 4, s3d: 410 });
  const ACCOUNTS = [["4600", 4, "d"], ["5010", 5, "f"], ["5090", 5, "o"], ["6800", 6, "p"]];
  // Lower activity in July for consumables; the other rows are spread evenly.
  const PROFILES = { even: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], activity: [9, 9, 9, 9, 9, 8, 4, 8, 9, 9, 9, 8] };
  // Months 1 to 11 are rounded down and December takes what is left; rest is what December holds beyond its own share.
  const spread = (amount, w) => {
    const sumW = w.reduce((a, b) => a + b, 0);
    const parts = w.slice(0, 11).map((x) => Math.floor((amount * x) / sumW));
    const last = amount - parts.reduce((a, b) => a + b, 0);
    return Object.assign(parts.concat(last), { rest: last - Math.floor((amount * w[11]) / sumW) });
  };
  const fill = (text, values) => text.replace(/\{(\w)\}/g, (_, k) => values[k]);
  // Outer whitespace only: "1 2" must fail validation rather than become 12.
  const plain = (v) => String(v ?? "").trim().replace(",", ".");
  const sum = (rows, key) => rows.reduce((a, x) => a + x[key], 0);
  const amount = (c, key, f, d) => (key === "f" ? f * c.avg * 100 : (key === "d" ? d : c[key]) * 1000);

  function budgetCycle(state = {}) {
    const st = { ...CYCLE_DEFAULTS, ...state };
    const errors = [];
    const source = CYCLE.flatMap((c) => ACCOUNTS.map(([acc, , key]) => ({ id: c.id, acc, key, c, amt: amount(c, key, c.f, c.d) })));
    const sheets = CYCLE.map((c, k) => {
      const fm = /^(\d{1,3})(?:\.(\d))?$/.exec(plain(st["s" + (k + 1) + "f"]));
      const dm = /^\d{1,5}$/.exec(plain(st["s" + (k + 1) + "d"]));
      if (!fm) errors.push({ field: "s" + (k + 1) + "f", msg: fill(("{s}: FTEs must be a number from 0 to 999.9 with at most one decimal."), { s: c.id }) });
      if (!dm) errors.push({ field: "s" + (k + 1) + "d", msg: fill(("{s}: consumables must be a whole number of NOK thousands from 0 to 99999, without separators."), { s: c.id }) });
      const labels = [4, 5, 6].map((s) => ("Total, account series ") + s);
      if (st.mangler && !k) labels.splice(1, 1);
      return { c, labels, f: fm && Number(fm[1]) * 10 + Number(fm[2] || 0), d: dm && Number(dm[0]) };
    });
    // Formulas are only written into a sheet whose subtotal rows are each present once and in order.
    if (!errors.length) {
      for (const sh of sheets) {
        let last = -1;
        for (const l of [4, 5, 6].map((s) => ("Total, account series ") + s)) {
          const at = sh.labels.indexOf(l);
          if (at < 0) errors.push({ msg: fill(("{s}: the subtotal row “{l}” is missing. The formulas are not written."), { s: sh.c.id, l }) });
          else if (at < last || sh.labels.lastIndexOf(l) !== at) errors.push({ msg: fill(("{s}: the subtotal row “{l}” appears more than once or out of order. The formulas are not written."), { s: sh.c.id, l }) });
          last = Math.max(last, at);
        }
      }
    }
    const totals = { source: sum(source, "amt") };
    if (errors.length)
      return { ok: false, errors, source, totals, summary: ("The calculation has stopped and no export rows are written:") + " " + errors.map((x) => x.msg).join(" ") };
    for (const sh of sheets)
      sh.rows = ACCOUNTS.map(([acc, series, key]) => ({ acc, series, key, amt: amount(sh.c, key, sh.f, sh.d), src: amount(sh.c, key, sh.c.f, sh.c.d) }));
    const all = sheets.flatMap((sh) => sh.rows.map((r) => ({ ...r, id: sh.c.id })));
    // As in the export routine, a row with zero is not written.
    const rows = all.filter((r) => r.amt !== 0).map((r) => ({ ...r, profile: r.acc === "4600" ? "activity" : "even" }));
    for (const r of rows) r.months = spread(r.amt, PROFILES[r.profile]);
    const months = Array.from({ length: 12 }, (_, i) => rows.reduce((a, r) => a + r.months[i], 0));
    Object.assign(totals, { sheets: sum(all, "amt"), exported: sum(rows, "amt"), months: months.reduce((a, b) => a + b, 0) });
    totals.edits = totals.sheets - totals.source;
    const summary = fill(("Check: source {a} + changes {b} = sheets {c} = export {d} NOK. Export rows: {n}. Rows of NOK 0 skipped: {z}."), { a: fmt(totals.source), b: fmt(totals.edits), c: fmt(totals.sheets), d: fmt(totals.exported), n: rows.length, z: all.length - rows.length });
    return { ok: true, errors, source, sheets, rows, months, totals, summary };
  }

  // One line saying where the last edited field leaves its row against the source file, the same signed difference as
  // the row's changed line in the statement, and the export, in kroner. A stop is stated in the statement only.
  function consequence(r, fieldName) {
    if (!r.ok) return "";
    const m = /^s([123])([fd])$/.exec(fieldName || "");
    if (!m) return ("Edit FTEs or consumables above to see the effect on payroll, sheets and export.");
    const sh = r.sheets[Number(m[1]) - 1];
    const kind = m[2];
    const x = sh.rows.find((y) => y.key === kind);
    const diff = x.amt - x.src;
    if (!diff) return ("Edit FTEs or consumables above to see the effect on payroll, sheets and export.");
    const tpl = kind === "f"
      ? (diff > 0 ? ("Payroll in {s} increases by NOK {v} against the source file. The export becomes NOK {t}.") : ("Payroll in {s} decreases by NOK {v} against the source file. The export becomes NOK {t}."))
      : (diff > 0 ? ("Consumables in {s} increase by NOK {v} against the source file. The export becomes NOK {t}.") : ("Consumables in {s} decrease by NOK {v} against the source file. The export becomes NOK {t}."));
    return fill(tpl, { s: sh.c.id, v: fmt(Math.abs(diff)), t: fmt(r.totals.exported) });
  }

  const signed = (v) => (v > 0 ? "+" : "") + fmt(v);
  const lineName = (x) => x.id + " · " + x.acc + " " + ({"4600":"Consumables","5010":"Fixed pay","5090":"Other pay","6800":"Other operating costs"})[x.acc];
  const sheetLines = (r) => r.sheets.flatMap((sh) => sh.rows.map((x) => ({ ...x, id: sh.c.id, sh, d: x.amt - x.src })));
  // Twelve months in thousand kroner that add up to the rounded total: each month rounded down, and the thousands
  // that leaves over go one each to the months with the largest remainders. Every cell stays within 1 of its value.
  const thousands = (vs) => {
    const k = vs.map((v) => Math.floor(v / 1000));
    const left = Math.round(vs.reduce((a, b) => a + b, 0) / 1000) - k.reduce((a, b) => a + b, 0);
    for (const i of vs.map((_, i) => i).sort((a, b) => (vs[b] % 1000) - (vs[a] % 1000) || a - b).slice(0, left)) k[i] += 1;
    return k;
  };
  // The followed account: its chain from the source file to its export row, and its own twelve months (none for a
  // row that is not written). Without an account, the hint (once script runs and there is a line to choose) and the
  // twelve monthly totals.
  function follow(r, key, hint) {
    const x = key ? sheetLines(r).find((y) => y.id + "|" + y.acc === key) : null;
    const row = x && r.rows.find((y) => y.id === x.id && y.acc === x.acc);
    let chain = hint ? ("Choose a changed line to follow the account from source file to months.") : "";
    if (x) {
      const basis = x.key === "f" ? fill(("{f} FTEs × {a} = {v}"), { f: fmt(x.sh.f / 10, 1), a: fmt(x.sh.c.avg * 1000), v: fmt(x.amt) })
        : (x.key === "d" ? ("Proposal") : ("Source file")).toLowerCase() + " " + fmt(x.amt);
      chain = "<span>" + fill(("{k}: source file {s}. Sheet: {b}. {e}"), { k: lineName(x), s: fmt(x.src), b: basis, e: row ? fill(("Export row {c} with period profile “{p}”."), { c: x.acc, p: ({"even":"Even","activity":"Activity, lower in July"})[row.profile] }) : ("Rows of NOK 0 are not written.") }) + "</span>";
    }
    if (x && !row) return { chain, months: "" };
    const shown = row ? row.months : r.months;
    const rest = row ? row.months.rest : r.rows.reduce((a, y) => a + y.months.rest, 0);
    const cells = thousands(shown).map((v) => fmt(v));
    const wide = Math.max(...cells.map((v) => v.length));
    return {
      chain,
      months: (row ? '<p class="st-for">' + lineName(x) + "</p>" : "") + "<ol" + (wide > 5 ? ' class="is-' + Math.min(wide, 7) + '"' : "") + ">" +
        cells.map((v, i) => "<li><span>" + (["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"])[i] + "</span>" + v + "</li>").join("") + "</ol>" +
        '<p class="st-note">' + ("Amounts in NOK thousand.") + (row ? "" : " " + ("Consumables follow activity, lower in June, August and December and lowest in July; pay and other operating costs are spread evenly.")) + (rest ? " " + fill(("Remainder after rounding, placed in December: NOK {v}."), { v: fmt(rest) }) : "") + "</p>",
    };
  }

  // The reconciliation as an accountant's statement: each total is checked against the one before it, and the mark
  // only shows when the two amounts are equal. live adds what needs script: a button per changed line and the hint.
  // A stop shows its message once, at the sheets; an invalid input is stated at its field, so the sheets only say they are stopped.
  function statement(r, key, live) {
    const line = (label, value, check = "", cls = "") => '<div class="st-line' + cls + '"><span class="st-label">' + label + '</span> <span class="st-amt">' + value + "</span> " + check + "</div>";
    const head = '<div class="st-line st-head"><h4>' + ("Reconciliation") + '</h4><span class="st-amt">' + ("NOK") + "</span></div>" + line(("Source file"), fmt(r.totals.source));
    if (!r.ok)
      return head + '<div class="st-line"><span class="st-label">' + ("Sheets") + '</span><div class="demo-error st-stop">' +
        (r.errors.every((x) => x.field) ? "<p>" + ("The export is stopped until the error in step 2 is fixed.") + "</p>" : r.errors.map((x) => "<p>" + x.msg + "</p>").join("")) + "</div></div>" +
        line(("Export"), ("not written"), "", " is-off") + line(("Twelve months"), ("not written"), "", " is-off");
    const changed = sheetLines(r).filter((x) => x.d);
    const max = Math.max(...changed.map((x) => Math.abs(x.d)));
    const check = (a, b, text) => '<span class="st-check">' + (a === b ? '<span class="st-mark" role="img" aria-label="' + ("agrees") + '">✓</span> ' + text : "") + "</span>";
    const list = changed.length ? '<ul class="st-changes">' + changed.map((x) => {
      const k = x.id + "|" + x.acc;
      const inner = '<span class="st-label">' + lineName(x) + '</span> <span class="st-amt">' + signed(x.d) + '</span><span class="st-bar" aria-hidden="true"><span class="' +
        (x.d < 0 ? "down" : "up") + '" style="--w:' + Math.max(0.02, Math.abs(x.d) / max).toFixed(3) + '"></span></span>';
      return "<li>" + (live ? '<button type="button" class="st-line st-change" data-follow="' + k + '" aria-pressed="' + (k === key) + '">' + inner + "</button>" : '<div class="st-line st-change">' + inner + "</div>") + "</li>";
    }).join("") + "</ul>" : '<p class="st-none">' + ("No changes against the source file.") + "</p>";
    const zero = sheetLines(r).length - r.rows.length;
    const exportNote = fill(("{n} rows"), { n: r.rows.length }) + (zero ? ", " + fill(zero === 1 ? ("{z} zero row skipped") : ("{z} zero rows skipped"), { z: zero }) : "");
    const f = follow(r, key, live && changed.length > 0);
    return head + line(("Changes in the sheets"), signed(r.totals.edits)) + list + '<p class="st-chain" data-st-chain>' + f.chain + "</p>" +
      line(("Sheets"), fmt(r.totals.sheets), check(r.totals.source + sum(changed, "d"), r.totals.sheets, ("source plus changes")), " st-total") +
      line(("Export") + ' <span class="st-note">· ' + exportNote + "</span>", fmt(r.totals.exported), check(r.totals.exported, r.totals.sheets, ("equals the sheets"))) +
      line(("Twelve months"), fmt(r.totals.months), check(r.totals.months, r.totals.exported, ("equals the export"))) +
      '<div class="st-months" data-st-months>' + f.months + "</div>";
  }

  // Every row behind the statement: the source file, the three sheets, the export and the months.
  function rowsMarkup(r) {
    const tbl = (cap, heads, num, rows, id) => '<div class="table-scroll" tabindex="0" role="region" aria-label="' + cap + '"><table' + (id ? ' id="' + id + '"' : "") +
      "><caption>" + cap + "</caption><thead><tr>" + heads.map((h, i) => '<th scope="col"' + (num[i] ? ' class="number"' : "") + ">" + h + "</th>").join("") +
      "</tr></thead><tbody>" + rows.map((row) => "<tr" + (row.sum ? ' class="sum-row"' : "") + ">" + row.map((cell, i) =>
        (i ? "<td" : '<th scope="row"') + (num[i] ? ' class="number"' : "") + ">" + cell + (i ? "</td>" : "</th>")).join("") + "</tr>").join("") + "</tbody></table></div>";
    const total = (label, cells) => Object.assign([label, ...cells], { sum: true });
    const source = tbl(("Central source file, one row per cost centre and account"), [("Cost centre"), ("Account"), ("FTEs"), ("Average cost (NOK)"), ("Amount (NOK)")], [0, 0, 1, 1, 1],
      r.source.map((x) => [x.id, x.acc + " " + ({"4600":"Consumables","5010":"Fixed pay","5090":"Other pay","6800":"Other operating costs"})[x.acc], x.key === "f" ? fmt(x.c.f / 10, 1) : "", x.key === "f" ? fmt(x.c.avg * 1000) : "", fmt(x.amt)])
        .concat([total(("Source file total"), ["", "", "", fmt(r.totals.source)])]));
    if (!r.ok) return source + '<p class="cycle-blocked">' + ("The export is stopped until the error in step 2 is fixed.") + "</p>";
    const sheets = r.sheets.map((sh) => {
      const body = [];
      for (const s of [4, 5, 6]) {
        const part = sh.rows.filter((x) => x.series === s);
        for (const x of part)
          body.push([x.acc + " " + ({"4600":"Consumables","5010":"Fixed pay","5090":"Other pay","6800":"Other operating costs"})[x.acc], x.key === "f" ? fmt(sh.f / 10, 1) + " × " + fmt(sh.c.avg * 1000) : x.key === "d" ? ("Proposal") : ("Source file"), fmt(x.amt), signed(x.amt - x.src)]);
        body.push(total(("Total, account series ") + s, ["", fmt(sum(part, "amt")), signed(sum(part, "amt") - sum(part, "src"))]));
      }
      body.push(total(("Cost centre total"), ["", fmt(sum(sh.rows, "amt")), signed(sum(sh.rows, "amt") - sum(sh.rows, "src"))]));
      return tbl(("Sheet ") + sh.c.id, [("Account"), ("Basis"), ("Amount (NOK)"), ("Change (NOK)")], [0, 0, 1, 1], body);
    }).join("");
    const exported = tbl(("Export rows in the standard flat-file format"), [("Key"), ("Account series"), ("Amount (NOK)"), ("Period profile")], [0, 0, 1, 0],
      r.rows.map((x) => [x.id + "-" + x.acc, ("Account series") + " " + x.series, fmt(x.amt), ({"even":"Even","activity":"Activity, lower in July"})[x.profile]])
        .concat([total(("Export total"), ["", fmt(r.totals.exported), ""])]), "table-budsjett");
    const monthly = tbl(("Amount per month, all export rows pooled"), [("Month"), ("Amount (NOK)")], [0, 1],
      r.months.map((v, i) => [(["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"])[i], fmt(v)]).concat([total(("Export total"), [fmt(r.totals.months)])]));
    return source + sheets + exported + monthly;
  }

  function budgetCycleMarkup(r, key = "", live = false) {
    return { statement: '<div class="statement">' + statement(r, key, live) + "</div>", rows: rowsMarkup(r) };
  }

  // Local state only: no URL sync. The panel recalculates on every input; Reset restores the defaults. One account is
  // followed at a time: the line pinned with its button (until it is chosen again, stops differing from the source file,
  // Reset or Escape).
  function mount(section) {
    const panel = section.querySelector("[data-cycle-panel]");
    const inputs = [...panel.querySelectorAll("input[name]")];
    const out = (name) => section.querySelector('[data-cycle-out="' + name + '"]');
    const missing = section.querySelector("[data-cycle-missing]");
    const resetBtn = section.querySelector("[data-cycle-reset]");
    let lastField = null;
    let last = null;
    let pinned = "";
    // The buttons stay in place, so keyboard focus survives; only the chain and the month row are redrawn.
    const show = () => {
      if (!last.ok) return;
      const buttons = section.querySelectorAll("[data-follow]");
      for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.follow === pinned));
      const f = follow(last, pinned, buttons.length > 0);
      section.querySelector("[data-st-chain]").innerHTML = f.chain;
      section.querySelector("[data-st-months]").innerHTML = f.months;
    };
    const run = () => {
      const state = Object.fromEntries(inputs.map((i) => [i.name, i.value]));
      state.mangler = missing.getAttribute("aria-pressed") === "true";
      last = budgetCycle(state);
      if (!(last.ok && sheetLines(last).some((x) => x.d && x.id + "|" + x.acc === pinned))) pinned = "";
      const m = budgetCycleMarkup(last, pinned, true);
      for (const i of inputs) {
        const err = last.errors.find((x) => x.field === i.name);
        const note = document.getElementById("feil-" + i.name);
        if (err) i.setAttribute("aria-invalid", "true");
        else i.removeAttribute("aria-invalid");
        if (note) {
          note.textContent = err ? err.msg : "";
          note.hidden = !err;
        }
      }
      out("statement").innerHTML = m.statement;
      out("rows").innerHTML = m.rows;
      // One announcement per change: the visible delta while the run is OK, the hidden summary only while it is stopped.
      out("status").textContent = last.ok ? "" : last.summary;
      out("delta").textContent = consequence(last, lastField);
      show();
    };
    panel.addEventListener("input", (event) => {
      if (event.target && event.target.name) lastField = event.target.name;
      run();
    });
    missing.addEventListener("click", () => {
      missing.setAttribute("aria-pressed", String(missing.getAttribute("aria-pressed") !== "true"));
      run();
    });
    resetBtn.addEventListener("click", () => {
      for (const i of inputs) i.value = i.defaultValue;
      missing.setAttribute("aria-pressed", "false");
      lastField = null;
      pinned = "";
      run();
    });
    out("statement").addEventListener("click", (event) => {
      const b = event.target.closest("[data-follow]");
      if (!b) return;
      pinned = pinned === b.dataset.follow ? "" : b.dataset.follow;
      show();
    });
    section.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !pinned) return;
      pinned = "";
      show();
    });
    // Opened from the front-page check: start with the same fault switched on and arrive at its stop message.
    if (root.R8Arrive(() => section.querySelector(".demo-error"), missing)) missing.setAttribute("aria-pressed", "true");
    panel.hidden = false;
    run();
  }

  return { CYCLE_DEFAULTS, budgetCycle, consequence, budgetCycleMarkup, mount };
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = create(require("../runtime-copy.cjs").nb.budget, require("./fmt.js").fmt);
  module.exports.create = create;
} else {
  root.R8Budget = create({}, root.R8Fmt);
  const cycle = document.querySelector("[data-cycle]");
  if (cycle) root.R8Budget.mount(cycle);
}
})(typeof window !== "undefined" ? window : globalThis);
