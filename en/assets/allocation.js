/*Synthetic four-branch sterile logistics allocation model.*/ (function (root) {
"use strict";
function create(copy, fmt) {
  const CLINICS = ["SYN-A", "SYN-B", "SYN-C", "SYN-D"];
  const BRANCHES = [
    { id: "drift", rows: { "SYN-A": [4200, 3100], "SYN-B": [2600, 2300], "SYN-C": [1800, 1500], "SYN-D": [1400, 1100] } },
    { id: "okonomi", rows: { "SYN-A": [5200, 1300], "SYN-B": [2900, 900], "SYN-C": [2100, 1100], "SYN-D": [1800, 700] } },
    { id: "kvalitet", rows: { "SYN-A": [18, 6], "SYN-B": [22, 10], "SYN-C": [9, 4], "SYN-D": [11, 4] } },
    { id: "belastning", rows: { "SYN-A": [900, 520], "SYN-B": [1400, 610], "SYN-C": [300, 280], "SYN-D": [400, 190] } },
  ];
  const DEFAULTS = Object.freeze({ w: Object.freeze([40, 25, 20, 15]), fault: "" });
  const FAULTS = ["", "umappet", "skjema"];
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const n1 = (v) => Math.round(v * 10) / 10;
  const pctBp = (bp) => fill(("{v}%"), { v: fmt(bp / 100, 2) });

  function lrBp(vals) {
    const scaled = vals.map((v) => v * 10000);
    const floors = scaled.map((x) => Math.floor(x + 1e-12));
    const rem = 10000 - floors.reduce((a, b) => a + b, 0);
    const order = scaled
      .map((x, i) => ({ i, r: Math.round((x - floors[i]) * 1e9) }))
      .sort((a, b) => b.r - a.r || a.i - b.i);
    for (let k = 0; k < rem; k++) floors[order[k].i]++;
    return floors;
  }

  const RAW_BRANCH = BRANCHES.map((b) => {
    const t0 = CLINICS.reduce((s, c) => s + b.rows[c][0], 0);
    const t1 = CLINICS.reduce((s, c) => s + b.rows[c][1], 0);
    return CLINICS.map((c) => ((b.rows[c][0] / t0) + (b.rows[c][1] / t1)) / 2);
  });
  const BRANCH_BP = RAW_BRANCH.map(lrBp);
  const RAW_ENVELOPE = CLINICS.map((_, c) => {
    const vals = RAW_BRANCH.map((rb) => rb[c]);
    return [Math.min(...vals), Math.max(...vals)];
  });
  const ENVELOPE_BP = RAW_ENVELOPE.map(([mn, mx]) => [Math.round(mn * 10000), Math.round(mx * 10000)]);

  function allocate(state = {}) {
    const rawW = Array.isArray(state.w) && state.w.length === 4 ? state.w : DEFAULTS.w;
    const w = rawW.map((v) => {
      const num = Number(v);
      return Number.isFinite(num) ? Math.min(100, Math.max(0, Math.round(num))) : 0;
    });
    const fault = FAULTS.includes(state.fault) ? state.fault : "";
    const st = { w, fault };
    const sumW = w.reduce((a, b) => a + b, 0);
    const audits = BRANCHES.map((b) => ({
      id: b.id,
      schemaOk: !(fault === "skjema" && b.id === "belastning"),
      unmapped: fault === "umappet" && b.id === "okonomi" ? ["SYN-X"] : [],
    }));
    if (fault === "umappet") return { ok: false, st, sumW, audits, error: ("Consolidation stops. The row for SYN-X in the finance branch has no division mapping. Rows without a valid division are not allocated silently.") };
    if (fault === "skjema") return { ok: false, st, sumW, audits, error: ("Consolidation stops. The burden branch is missing the column \"Transport runs\" (received \"Transports\"). The schema must match before data moves to consolidation.") };
    if (sumW <= 0) return { ok: false, st, sumW, audits, error: ("At least one weight must be greater than zero.") };

    const normW = w.map((v) => v / sumW);
    const rawShares = CLINICS.map((_, c) => RAW_BRANCH.reduce((s, rb, b) => s + normW[b] * rb[c], 0));
    const shares = lrBp(rawShares);
    const flows = BRANCHES.map((_, b) => CLINICS.map((_, c) => normW[b] * RAW_BRANCH[b][c]));
    const leaderIdx = shares.indexOf(Math.max(...shares));
    return {
      ok: true,
      st,
      sumW,
      normW,
      audits,
      rawBranch: RAW_BRANCH,
      branch: BRANCH_BP,
      rawShares,
      shares,
      rawEnvelope: RAW_ENVELOPE,
      envelope: ENVELOPE_BP,
      flows,
      leader: CLINICS[leaderIdx],
    };
  }

  function auditCardsHtml(r) {
    return '<div class="workbook-flow">' + r.audits.map((a, bi) => {
      const bad = !a.schemaOk || a.unmapped.length > 0;
      const cols = ([["Processed trays","Operating-room hours"],["Sterile supplies, NOK thousand","Inventory value, NOK thousand"],["Instrument deviations","Urgent orders"],["Washing hours in the division","Transport runs"]])[bi];
      const schemaTxt = a.schemaOk ? ("as expected") : ("column \"Transport runs\" missing (received \"Transports\")");
      const rowsTxt = a.unmapped.length ? ("SYN-X has no division mapping") : ("all linked to a division");
      return '<article class="wb-card' + (bad ? " is-fault" : "") + '"><h4>' + esc((["Operations","Finance","Quality and resilience","Burden"])[bi]) +
        (bad ? ' <span class="wb-badge">' + esc(("Stop")) + "</span>" : "") +
        '</h4><p class="wb-ind">' + esc(cols[0]) + " · " + esc(cols[1]) +
        '</p><dl class="wb-audit"><div><dt>' + esc(("Schema")) + "</dt><dd>" + esc(schemaTxt) +
        "</dd></div><div><dt>" + esc(("Rows")) + "</dt><dd>" + esc(rowsTxt) + "</dd></div></dl></article>";
    }).join("") + "</div>";
  }

  // w is the width of the slot the figure sits in. Below the natural 560 px both sides stay in view (never under 288 px):
  // labels on two lines, narrower nodes, node slots at least 28 px apart, and a 28 px hit area across each node's label.
  function alluvialSvgHtml(r, focus = "clinic:1", w = 560) {
    const compact = w < 560;
    const W = compact ? Math.max(288, Math.floor(w)) : 560, H = compact ? 268 : 236;
    const Y0 = compact ? 16 : 18, FLOW_H = compact ? 150 : 160, GAP_Y = compact ? 28 : 14, NW = compact ? 12 : 16;
    const XL = compact ? 70 : 136, XR = compact ? W - 70 : 408, XMID = compact ? (XL + NW + XR) / 2 : 280;
    const label = (x, cy, anchor, name, value, cls) => '<text class="' + cls + '" x="' + x + '" y="' + n1(compact ? cy - 2 : cy + 4) + '"' +
      (anchor ? ' text-anchor="' + anchor + '"' : "") + ">" +
      (compact ? esc(name) + '<tspan x="' + x + '" y="' + n1(cy + 12) + '">' + esc(value) + "</tspan>" : esc(name + " " + value)) + "</text>";
    const hit = (x, cy, wd) => (compact ? '<rect class="alluv-hit" x="' + x + '" y="' + n1(cy - 14) + '" width="' + wd + '" height="28"/>' : "");
    const leftNodes = [];
    let ly = Y0;
    for (let b = 0; b < 4; b++) {
      const h = r.normW[b] * FLOW_H;
      leftNodes.push({ b, y: ly, h, cy: ly + Math.max(2, h) / 2 });
      ly += h + GAP_Y;
    }
    const rightNodes = [];
    let ry = Y0;
    for (let c = 0; c < 4; c++) {
      const h = r.rawShares[c] * FLOW_H;
      rightNodes.push({ c, y: ry, h, cy: ry + Math.max(2, h) / 2 });
      ry += h + GAP_Y;
    }
    const srcY = leftNodes.map((n) => n.y);
    const dstY = rightNodes.map((n) => n.y);
    const [fKind, fIdxStr] = focus.split(":");
    const fIdx = Number(fIdxStr);
    const dimPaths = [];
    const hiPaths = [];
    for (let b = 0; b < 4; b++) {
      for (let c = 0; c < 4; c++) {
        const rh = r.flows[b][c] * FLOW_H;
        const sy0 = srcY[b], sy1 = sy0 + rh;
        const ty0 = dstY[c], ty1 = ty0 + rh;
        srcY[b] = sy1;
        dstY[c] = ty1;
        if (rh <= 0.05) continue;
        const d = "M" + (XL + NW) + " " + n1(sy0) +
          " C" + XMID + " " + n1(sy0) + " " + XMID + " " + n1(ty0) + " " + XR + " " + n1(ty0) +
          " L" + XR + " " + n1(ty1) +
          " C" + XMID + " " + n1(ty1) + " " + XMID + " " + n1(sy1) + " " + (XL + NW) + " " + n1(sy1) + " Z";
        const tip = fill(("{b} to {c}: branch share {bs} × weight {w} = {pp} percentage points contribution."), {
          b: (["Operations","Finance","Quality and resilience","Burden"])[b],
          c: CLINICS[c],
          bs: pctBp(r.branch[b][c]),
          w: fill(("{v}%"), { v: fmt(r.normW[b] * 100, 1) }),
          pp: fmt(r.flows[b][c] * 100, 2),
        });
        const match = (fKind === "clinic" && fIdx === c) || (fKind === "branch" && fIdx === b);
        const el = '<path class="alluv-ribbon ' + (match ? "is-focus" : "is-dim") + '" d="' + d + '" data-tip="' + esc(tip) + '"/>';
        if (match) hiPaths.push(el);
        else dimPaths.push(el);
      }
    }
    let nodesSvg = "";
    for (const n of leftNodes) {
      const active = fKind === "branch" && fIdx === n.b;
      const wPct = fill(("{v}%"), { v: fmt(r.normW[n.b] * 100, 0) });
      const tip = fill(("{b}: relative weight {w} ({p} of total weight). Select to highlight its contributions."), { b: (["Operations","Finance","Quality and resilience","Burden"])[n.b], w: r.st.w[n.b], p: fill(("{v}%"), { v: fmt(r.normW[n.b] * 100, 1) }) });
      nodesSvg += '<g class="alluv-node" data-focus="branch:' + n.b + '" tabindex="0" role="button" aria-pressed="' + String(active) + '" aria-label="' + esc(tip) + '" data-tip="' + esc(tip) + '">' + hit(0, n.cy, XL + NW) +
        '<rect class="alluv-bar' + (n.h <= 0.1 ? " is-zero" : "") + (active ? " is-active" : "") + '" x="' + XL + '" y="' + n1(n.y) + '" width="' + NW + '" height="' + n1(Math.max(2, n.h)) + '" rx="2"/>' +
        label(XL - (compact ? 6 : 8), n.cy, "end", (["Operations","Finance","Quality","Burden"])[n.b], wPct, "alluv-lbl" + (active ? " strong" : "") + (n.h <= 0.1 ? " muted" : "")) + "</g>";
    }
    for (const n of rightNodes) {
      const active = fKind === "clinic" && fIdx === n.c;
      const tip = fill(("{c}: consolidated share {s} (range {lo} to {hi}). Select to highlight incoming contributions."), { c: CLINICS[n.c], s: pctBp(r.shares[n.c]), lo: pctBp(r.envelope[n.c][0]), hi: pctBp(r.envelope[n.c][1]) });
      nodesSvg += '<g class="alluv-node" data-focus="clinic:' + n.c + '" tabindex="0" role="button" aria-pressed="' + String(active) + '" aria-label="' + esc(tip) + '" data-tip="' + esc(tip) + '">' + hit(XR, n.cy, W - XR) +
        '<rect class="alluv-bar is-clinic' + (active ? " is-active" : "") + '" x="' + XR + '" y="' + n1(n.y) + '" width="' + NW + '" height="' + n1(Math.max(2, n.h)) + '" rx="2"/>' +
        label(XR + NW + (compact ? 6 : 8), n.cy, "", CLINICS[n.c], pctBp(r.shares[n.c]), "alluv-lbl" + (active ? " strong" : "")) + "</g>";
    }
    return '<div class="chart-frame" data-tip-frame><div class="figure-scroll" tabindex="0" role="region" aria-label="' + esc(("Alluvial flow from four fictitious branch models to four fictitious divisions")) + '">' +
      '<svg class="figure-svg alluvial-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(("Alluvial flow from four fictitious branch models to four fictitious divisions")) + '">' +
      dimPaths.join("") + hiPaths.join("") + nodesSvg + "</svg>" +
      '</div><div class="chart-tooltip" role="tooltip" data-tip-box hidden></div></div>' +
      '<p class="figure-note chart-caption">' + esc(("Synthetic model made for this page: branch grouping, indicators and shares are fictitious. Shows shares only, never kroner.")) + "</p>";
  }

  function corridorHtml(r, focus = "clinic:1") {
    const [fKind, fIdxStr] = focus.split(":");
    const fIdx = Number(fIdxStr);
    const focusLine = fKind === "clinic"
      ? fill(("Highlighted: {c} ({s}) = {parts}."), {
        c: CLINICS[fIdx],
        s: pctBp(r.shares[fIdx]),
        parts: BRANCHES.map((_, b) => (["Operations","Finance","Quality","Burden"])[b] + " " + fmt(r.flows[b][fIdx] * 100, 2) + " " + ("pp")).join(" · "),
      })
      : fill(("Highlighted: {b} (weight {w}) contributes {parts}."), {
        b: (["Operations","Finance","Quality and resilience","Burden"])[fIdx],
        w: fill(("{v}%"), { v: fmt(r.normW[fIdx] * 100, 1) }),
        parts: CLINICS.map((c, ci) => c + " " + fmt(r.flows[fIdx][ci] * 100, 2) + " " + ("pp")).join(" · "),
      });
    const rows = CLINICS.map((c, ci) => {
      const active = fKind === "clinic" && fIdx === ci;
      const loPct = r.rawEnvelope[ci][0] * 100;
      const hiPct = r.rawEnvelope[ci][1] * 100;
      const curPct = r.rawShares[ci] * 100;
      const leftStyle = n1(loPct * 2) + "%";
      const widthStyle = n1((hiPct - loPct) * 2) + "%";
      const dotStyle = n1(curPct * 2) + "%";
      return '<li><button type="button" class="corridor-row' + (active ? " is-active" : "") + '" data-focus="clinic:' + ci + '" aria-pressed="' + String(active) + '">' +
        '<span class="corridor-name"><strong>' + esc(c) + "</strong> " + esc(pctBp(r.shares[ci])) + "</span>" +
        '<span class="corridor-track" aria-hidden="true"><span class="corridor-band" style="inset-inline-start:' + leftStyle + ";inline-size:" + widthStyle + '"></span>' +
        '<span class="corridor-dot" style="inset-inline-start:' + dotStyle + '"></span></span>' +
        '<span class="corridor-bounds">' + esc(fill(("{lo} to {hi}"), { lo: pctBp(r.envelope[ci][0]), hi: pctBp(r.envelope[ci][1]) })) + "</span></button></li>";
    }).join("");
    return '<p class="corridor-focus" aria-live="polite">' + esc(focusLine) + "</p>" +
      '<ul class="corridor-list" aria-label="' + esc(("Reachable share range per division if one branch alone decides")) + '">' + rows + "</ul>" +
      '<p class="figure-note">' + esc(("The range shows the lowest and highest possible share if one branch alone decides. It is not a confidence interval.")) + "</p>";
  }

  function allocationMarkup(r, withViz = false, focus = "clinic:1", w = 560) {
    const auditsHtml = auditCardsHtml(r);
    if (!r.ok) {
      return {
        status: ("Consolidation has stopped until the audit error is resolved."),
        out: auditsHtml + '<div class="demo-error" role="alert"><p>' + esc(r.error) + "</p></div>",
      };
    }
    const status = fill(("Weights {w}: {leader} holds the largest share. SYN-B receives {bShare} (reachable range {bLo} to {bHi} if one branch alone decides)."), {
      w: r.st.w.join(", "),
      leader: r.leader,
      bShare: pctBp(r.shares[1]),
      bLo: pctBp(r.envelope[1][0]),
      bHi: pctBp(r.envelope[1][1]),
    });
    const tbl = '<div class="table-scroll" tabindex="0" role="region" aria-label="' + esc(("Branch shares, consolidated allocation and range (fictitious divisions)")) + '">' +
      '<table id="table-utfyllende"><caption>' + esc(("Branch shares, consolidated allocation and range (fictitious divisions)")) + "</caption><thead><tr>" +
      '<th scope="col">' + esc(("Division")) + "</th>" +
      (["Operations","Finance","Quality","Burden"]).map((name) => '<th scope="col" class="number">' + esc(name) + "</th>").join("") +
      '<th scope="col" class="number">' + esc(("Consolidated")) + '</th><th scope="col">' + esc(("Range (min to max)")) + "</th></tr></thead><tbody>" +
      CLINICS.map((c, ci) => '<tr><th scope="row">' + esc(c) + "</th>" +
        BRANCHES.map((_, bi) => '<td class="number">' + esc(pctBp(r.branch[bi][ci])) + "</td>").join("") +
        '<td class="number"><strong>' + esc(pctBp(r.shares[ci])) + "</strong></td><td>" +
        esc(fill(("{lo} to {hi}"), { lo: pctBp(r.envelope[ci][0]), hi: pctBp(r.envelope[ci][1]) })) + "</td></tr>").join("") +
      '<tr class="sum-row"><th scope="row">' + esc(("Total")) + "</th>" +
      BRANCHES.map(() => '<td class="number">' + esc(pctBp(10000)) + "</td>").join("") +
      '<td class="number"><strong>' + esc(pctBp(10000)) + "</strong></td><td></td></tr></tbody></table></div>";
    return {
      status,
      out: (withViz ? alluvialSvgHtml(r, focus, w) + corridorHtml(r, focus) : "") + auditsHtml + tbl,
    };
  }

  function mount(section) {
    const panel = section.querySelector("[data-allocation-panel]");
    const out = section.querySelector("[data-allocation-out]");
    const status = section.querySelector("[data-allocation-status]");
    const sliders = [...panel.querySelectorAll('input[type="range"][data-branch]')];
    const sumEl = panel.querySelector("[data-weight-sum]");
    let st = { w: [...DEFAULTS.w], fault: "" };
    let focus = "clinic:1";
    // The flow takes the width of its slot and is drawn again when that width changes.
    let width = root.R8Fit(out, (w) => { width = w; render(null); });

    const render = (restoreFocus) => {
      const r = allocate(st);
      const m = allocationMarkup(r, true, focus, width);
      out.innerHTML = m.out;
      status.textContent = m.status;
      const frame = out.querySelector("[data-tip-frame]");
      if (frame && root.R8Tip) root.R8Tip.attach(frame);
      const sumW = st.w.reduce((a, b) => a + b, 0);
      if (sumEl) sumEl.textContent = fill(("Sum of relative weights: {s}. Weights are divided by their sum, so they do not have to total 100."), { s: sumW });
      sliders.forEach((sl, bi) => {
        sl.value = String(st.w[bi]);
        const share = sumW > 0 ? fmt((st.w[bi] / sumW) * 100, 1) : fmt(0, 1);
        const pctTxt = fill(("{v}%"), { v: share });
        sl.setAttribute("aria-valuetext", fill(("Relative weight {v}, which is {p} of total weight"), { v: st.w[bi], p: pctTxt }));
        const o = panel.querySelector('[data-branch-out="' + bi + '"]');
        if (o) o.textContent = st.w[bi] + " (" + pctTxt + ")";
      });
      for (const b of panel.querySelectorAll("[data-fault]")) b.setAttribute("aria-pressed", String(b.dataset.fault === st.fault));
      if (restoreFocus) out.querySelector(restoreFocus)?.focus({ preventScroll: true });
    };
    // The flow nodes and the corridor rows share data-focus values; focus returns to the kind that was used.
    const sel = (node) => (node.classList.contains("corridor-row") ? ".corridor-row" : ".alluv-node") +
      '[data-focus="' + node.getAttribute("data-focus") + '"]';

    panel.addEventListener("input", (event) => {
      const sl = event.target.closest('input[type="range"][data-branch]');
      if (!sl) return;
      st.w[Number(sl.dataset.branch)] = Number(sl.value);
      render(null);
    });
    panel.addEventListener("click", (event) => {
      const b = event.target.closest("button");
      if (!b) return;
      if (b.dataset.preset) {
        st.w = b.dataset.preset.split(",").map(Number);
        st.fault = "";
      } else if (b.dataset.fault) {
        st.fault = st.fault === b.dataset.fault ? "" : b.dataset.fault;
      } else if (b.hasAttribute("data-allocation-reset")) {
        st = { w: [...DEFAULTS.w], fault: "" };
        focus = "clinic:1";
      } else return;
      render(null);
    });
    out.addEventListener("click", (event) => {
      const node = event.target.closest("[data-focus]");
      if (!node) return;
      focus = node.getAttribute("data-focus");
      render(sel(node));
    });
    // Capture phase: the tooltip's own Escape handler sits on a descendant and would otherwise have run first.
    out.addEventListener("keydown", (event) => {
      const node = event.target.closest("[data-focus]");
      if (event.key === "Escape") {
        const box = out.querySelector("[data-tip-box]");
        if ((box && !box.hidden) || !node || focus === "clinic:1") return;
        focus = "clinic:1";
        render(sel(node));
        return;
      }
      if (node && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        focus = node.getAttribute("data-focus");
        render(sel(node));
      }
    }, true);

    panel.hidden = false;
    render(null);
  }

  return { DEFAULTS, CLINICS, BRANCHES, lrBp, allocate, allocationMarkup, mount };
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = create(require("../runtime-copy.cjs").nb.allocation, require("./fmt.js").fmt);
  module.exports.create = create;
} else {
  root.R8Allocation = create({}, root.R8Fmt);
  const sec = document.querySelector("[data-allocation]");
  if (sec) root.R8Allocation.mount(sec);
}
})(typeof window !== "undefined" ? window : globalThis);
