/*Synthetic benefits NPV and follow-up model (A-10).*/ (function (root) {
"use strict";
function create(copy, fmt) {
  const YEARS = [2026, 2027, 2028, 2029, 2030];
  const HOUR_RATE = 450;
  const USES = ["kapasitet", "innleie", "besparelse"];
  const PLAN = {
    investering: [900000, 0, 0, 0, 0],
    drift: [0, 60000, 60000, 60000, 60000],
    porto: [0, 180000, 180000, 180000, 180000],
    timer: [0, 1500, 1500, 1500, 1500],
    uteblitt: [0, 2, 3, 3, 3],
  };
  const REAL = {
    2026: { investering: [940000, true], drift: [0, true], porto: [0, true], timer: [0, true], uteblitt: [0, true] },
    2027: { investering: [0, true], drift: [60000, true], porto: [150000, true], timer: [1100, true], uteblitt: [1, true] },
    2028: { investering: [0, true], drift: [64000, true], porto: [172000, true], timer: [1300, false], uteblitt: [2, true] },
  };
  const DEFAULTS = Object.freeze({ rate: 40, use: "kapasitet", year: 2028 });
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const n1 = (v) => Math.round(v * 10) / 10;
  const disc = (net, rateTenths, t) => {
    if (net === 0) return 0;
    const sign = net < 0 ? -1 : 1;
    const v = sign * Math.round(Math.abs(net) / ((1 + rateTenths / 1000) ** t));
    return Object.is(v, -0) ? 0 : v;
  };

  function benefitPlan(state = {}) {
    const raw = { ...DEFAULTS, ...state };
    const rNum = Number(raw.rate);
    const rate = Number.isFinite(rNum) ? Math.min(80, Math.max(0, Math.round(rNum / 5) * 5)) : DEFAULTS.rate;
    const use = USES.includes(raw.use) ? raw.use : DEFAULTS.use;
    const yNum = Number(raw.year);
    const year = YEARS.includes(yNum) ? yNum : DEFAULTS.year;
    const st = { rate, use, year };
    if (use === "besparelse") return { ok: false, st, error: ("The check stops. Freed time has been booked as a saving in kroner without a documented change in expenditure. Book the time as capacity, or calculate assuming reduced spending on hired staff.") };

    let cumPlan = 0, cumValued = 0, cumReg = 0;
    let payPlan = null, payValued = null;
    let toDatePlan = 0, toDateReg = 0, lastRegYear = null;
    const flags = [];
    const rows = YEARS.map((y, t) => {
      const budgetNet = PLAN.porto[t] - PLAN.investering[t] - PLAN.drift[t];
      const timeKr = PLAN.timer[t] * HOUR_RATE;
      const planNet = use === "innleie" ? budgetNet + timeKr : budgetNet;
      const valuedNet = budgetNet + timeKr;
      const planDisc = disc(planNet, rate, t);
      const valuedDisc = disc(valuedNet, rate, t);
      cumPlan += planDisc;
      cumValued += valuedDisc;
      if (payPlan === null && cumPlan >= 0) payPlan = y;
      if (payValued === null && cumValued >= 0) payValued = y;

      const rec = y <= year && REAL[y] ? REAL[y] : null;
      let regNet = null, regDisc = null, regHours = null, regHoursMeasured = false;
      if (rec) {
        lastRegYear = y;
        const inv = rec.investering[1] ? rec.investering[0] : 0;
        const dr = rec.drift[1] ? rec.drift[0] : 0;
        const po = rec.porto[1] ? rec.porto[0] : 0;
        regHours = rec.timer[0];
        regHoursMeasured = rec.timer[1];
        const tm = use === "innleie" && regHoursMeasured ? regHours * HOUR_RATE : 0;
        regNet = po + tm - inv - dr;
        regDisc = disc(regNet, rate, t);
        cumReg += regDisc;
        toDatePlan += planDisc;
        toDateReg += regDisc;
        if (!regHoursMeasured && regHours > 0) flags.push(fill(("{y}: {h} hours are estimated, not measured, and do not count as realised."), { y, h: fmt(regHours) }));
      }
      return {
        y, t, planNet, planDisc, cumPlan, valuedDisc, cumValued,
        planHours: PLAN.timer[t], regHours, regHoursMeasured,
        regNet, regDisc, cumReg: rec ? cumReg : null,
      };
    });

    const yi = YEARS.indexOf(year);
    const recY = REAL[year] || null;
    const lineStatus = (key, planVal, higherIsWorse) => {
      if (!recY) return ("not yet recorded");
      const [val, measured] = recY[key];
      if (!measured) return ("estimated, not measured");
      if (higherIsWorse && val > planVal) return ("measured (above plan)");
      return ("measured");
    };
    const lines = [
      { name: ("Investment"), type: ("Finance"), plan: fill(("NOK {v}"), { v: fmt(-PLAN.investering[yi]) }), reg: recY ? fill(("NOK {v}"), { v: fmt(-recY.investering[0]) }) : ("not yet recorded"), status: lineStatus("investering", PLAN.investering[yi], true) },
      { name: ("Annual operations"), type: ("Finance"), plan: fill(("NOK {v}"), { v: fmt(-PLAN.drift[yi]) }), reg: recY ? fill(("NOK {v}"), { v: fmt(-recY.drift[0]) }) : ("not yet recorded"), status: lineStatus("drift", PLAN.drift[yi], true) },
      { name: ("Postage and dispatch"), type: ("Finance"), plan: fill(("NOK {v}"), { v: fmt(PLAN.porto[yi]) }), reg: recY ? fill(("NOK {v}"), { v: fmt(recY.porto[0]) }) : ("not yet recorded"), status: lineStatus("porto", PLAN.porto[yi], false) },
      { name: ("Freed time"), type: use === "innleie" ? ("Assumed reduced hire") : ("Capacity (not budget)"), plan: fmt(PLAN.timer[yi]) + " " + ("hours"), reg: recY ? fmt(recY.timer[0]) + " " + ("hours") : ("not yet recorded"), status: lineStatus("timer", PLAN.timer[yi], false) },
      { name: ("Reduction in no-shows"), type: ("Quality (not priced)"), plan: fmt(PLAN.uteblitt[yi]) + " " + ("percentage points"), reg: recY ? fmt(recY.uteblitt[0]) + " " + ("percentage points") : ("not yet recorded"), status: recY ? ("measured, not priced") : ("not yet recorded") },
    ];
    return {
      ok: true,
      st,
      rows,
      npv: { plan: cumPlan, valued: cumValued },
      toDate: { plan: toDatePlan, registered: toDateReg, lastRegYear },
      payback: { plan: payPlan, valued: payValued },
      lines,
      flags,
    };
  }

  const fmtKr = (v) => (v === null ? ("not yet recorded") : fill(("NOK {v}"), { v: fmt(v) }));
  // Axis and end labels in thousands; the panel title names the unit.
  const fmtK = (v) => fmt(Math.round(v / 1000));

  // w is the width of the slot the figure sits in. Below the natural 640 px the same figure is drawn at that width
  // (never under 256 px): narrower bars, the top title in HTML above the figure, the end value above the last point.
  function benefitsSvgHtml(r, w = 640) {
    const compact = w < 640;
    const W = compact ? Math.max(256, Math.floor(w)) : 640;
    const X0 = compact ? 46 : 76, PLOT_W = compact ? W - 50 : 508, COL_W = PLOT_W / 5;
    const BW = Math.min(24, Math.round(COL_W * 0.34));
    const cx = (t) => X0 + (t + 0.5) * COL_W;
    const TOP_Y = compact ? 10 : 24, TOP_H = compact ? 132 : 144, YR = TOP_Y + TOP_H;
    const isHire = r.st.use === "innleie";
    const yMin = -1000000, yMax = isHire ? 2400000 : 200000;
    const yTop = (v) => TOP_Y + ((yMax - v) / (yMax - yMin)) * TOP_H;
    const yZero = yTop(0);
    const ticks = isHire ? [2000000, 1000000, 0, -1000000] : [200000, 0, -500000, -1000000];
    const topTitle = esc(isHire ? ("Budget impact assuming reduced spending on hired staff, NOK thousand, discounted") : ("Budget impact in NOK thousand, discounted (fixed 2026 kroner)"));
    let svg = compact ? "" : '<text class="strong ben-panel-title" x="0" y="14">' + topTitle + "</text>";
    for (const tk of ticks) {
      const y = n1(yTop(tk));
      svg += '<line class="' + (tk === 0 ? "ben-zero" : "ben-grid") + '" x1="' + X0 + '" y1="' + y + '" x2="' + (X0 + PLOT_W) + '" y2="' + y + '"/>' +
        '<text class="muted ben-tick" x="' + (X0 - 8) + '" y="' + n1(y + 4) + '" text-anchor="end">' + esc(fmtK(tk)) + "</text>";
    }
    const planPts = [];
    const regPts = [];
    for (const row of r.rows) {
      const center = cx(row.t);
      const pBarY = row.planDisc >= 0 ? yTop(row.planDisc) : yZero;
      const pBarH = Math.max(2, Math.abs(yTop(row.planDisc) - yZero));
      const tipP = fill(("{y} plan: annual net {n}, discounted {d}, cumulative {c}."), { y: row.y, n: fmtKr(row.planNet), d: fmtKr(row.planDisc), c: fmtKr(row.cumPlan) });
      svg += '<rect class="ben-bar-plan' + (row.planDisc < 0 ? " is-neg" : "") + '" x="' + n1(center - BW - 1) + '" y="' + n1(pBarY) +
        '" width="' + BW + '" height="' + n1(pBarH) + '" rx="2" tabindex="-1" role="img" aria-label="' + esc(tipP) + '" data-tip="' + esc(tipP) + '"/>';
      if (row.regDisc !== null) {
        const rBarY = row.regDisc >= 0 ? yTop(row.regDisc) : yZero;
        const rBarH = Math.max(2, Math.abs(yTop(row.regDisc) - yZero));
        const tipR = fill(("{y} recorded: annual net {n}, discounted {d}, cumulative {c}."), { y: row.y, n: fmtKr(row.regNet), d: fmtKr(row.regDisc), c: fmtKr(row.cumReg) });
        svg += '<rect class="ben-bar-reg' + (row.regDisc < 0 ? " is-neg" : "") + '" x="' + n1(center + 1) + '" y="' + n1(rBarY) +
          '" width="' + BW + '" height="' + n1(rBarH) + '" rx="2" tabindex="-1" role="img" aria-label="' + esc(tipR) + '" data-tip="' + esc(tipR) + '"/>';
        regPts.push([center, yTop(row.cumReg), row]);
      }
      planPts.push([center, yTop(row.cumPlan), row]);
    }
    const pathOf = (pts) => pts.map(([px, py], i) => (i ? "L" : "M") + n1(px) + " " + n1(py)).join(" ");
    svg += '<path class="ben-cum-plan" d="' + pathOf(planPts) + '"/>';
    for (const [px, py, row] of planPts) {
      const tipC = fill(("{y} planned cumulative present value: {c}."), { y: row.y, c: fmtKr(row.cumPlan) });
      svg += '<circle class="ben-dot-plan" cx="' + n1(px) + '" cy="' + n1(py) + '" r="3.5" tabindex="-1" role="img" aria-label="' + esc(tipC) + '" data-tip="' + esc(tipC) + '"/>';
    }
    if (regPts.length) {
      svg += '<path class="ben-cum-reg" d="' + pathOf(regPts) + '"/>';
      const [lx, ly, lrow] = regPts[regPts.length - 1];
      const tipL = fill(("{y} recorded cumulative present value: {c}."), { y: lrow.y, c: fmtKr(lrow.cumReg) });
      svg += '<circle class="ben-dot-reg" cx="' + n1(lx) + '" cy="' + n1(ly) + '" r="4.5" tabindex="-1" role="img" aria-label="' + esc(tipL) + '" data-tip="' + esc(tipL) + '"/>';
    }
    const lastP = planPts[planPts.length - 1];
    // In the compact figure the end value sits above the last point, or below it where the top edge would cut it.
    svg += compact
      ? '<text class="ben-end-plan" x="' + (W - 2) + '" y="' + n1(lastP[1] - 9 >= 12 ? lastP[1] - 9 : lastP[1] + 17) + '" text-anchor="end">' + esc(fmtK(r.npv.plan)) + "</text>"
      : '<text class="ben-end-plan" x="' + (X0 + PLOT_W + 6) + '" y="' + n1(lastP[1] + 4) + '">' + esc(fmtK(r.npv.plan)) + "</text>";
    if (isHire && r.payback.plan) {
      const pi = YEARS.indexOf(r.payback.plan);
      const tag = esc(fill(("Positive {y}"), { y: r.payback.plan }));
      if (compact) {
        // Ends left of the payback point, above the bars of that year and the year before, so the rising line on
        // either side of the point stays clear of it.
        const near = r.rows.slice(Math.max(0, pi - 1), pi + 1).flatMap((row) => [row.planDisc, ...(row.regDisc === null ? [] : [row.regDisc])]);
        const tagY = Math.min(yZero, yTop(r.rows[pi].cumPlan), ...near.map(yTop)) - 8;
        svg += '<text class="ben-payback" x="' + n1(cx(pi) - 6) + '" y="' + n1(tagY) + '" text-anchor="end">' + tag + "</text>";
      } else {
        // Above both the payback year's bar and its cumulative point, so neither covers the tag.
        const tagY = Math.min(yZero, yTop(r.rows[pi].planDisc), yTop(r.rows[pi].cumPlan)) - 8;
        svg += '<text class="ben-payback" x="' + n1(cx(pi)) + '" y="' + n1(tagY) + '" text-anchor="middle">' + tag + "</text>";
      }
    }

    // Each year's whole column of the year row is its click area. The year chips are the keyboard path; marks take focus
    // on a click or tap for the tip, but are not Tab stops.
    const pillW = Math.min(48, COL_W - 2);
    for (const row of r.rows) {
      const sel = row.y === r.st.year;
      svg += '<g class="ben-year-btn" data-pick-year="' + row.y + '">' +
        '<rect class="ben-year-hit" x="' + n1(cx(row.t) - COL_W / 2) + '" y="' + YR + '" width="' + n1(COL_W) + '" height="32"/>' +
        (sel ? '<rect class="ben-year-pill" x="' + n1(cx(row.t) - pillW / 2) + '" y="' + (YR + 4) + '" width="' + n1(pillW) + '" height="20" rx="10"/>' : "") +
        '<text class="' + (sel ? "strong ben-year-sel" : "muted") + '" x="' + n1(cx(row.t)) + '" y="' + (YR + 18) + '" text-anchor="middle">' + row.y + "</text></g>";
    }

    const BOT_Y = compact ? YR + 66 : 216, BOT_H = compact ? 72 : 82, BOT_BOT = BOT_Y + BOT_H, H_MAX = 1600;
    const yH = (h) => BOT_BOT - (h / H_MAX) * BOT_H;
    svg += '<text class="strong ben-panel-title" x="0" y="' + (BOT_Y - (compact ? 22 : 8)) + '">' + esc(("Freed time, hours (separate unit)")) + "</text>";
    for (const ht of [0, 1500]) {
      const y = n1(yH(ht));
      svg += '<line class="' + (ht === 0 ? "ben-zero" : "ben-grid") + '" x1="' + X0 + '" y1="' + y + '" x2="' + (X0 + PLOT_W) + '" y2="' + y + '"/>' +
        '<text class="muted ben-tick" x="' + (X0 - 8) + '" y="' + n1(y + 4) + '" text-anchor="end">' + esc(fmt(ht) + " " + ("h")) + "</text>";
    }
    svg += '<g class="' + (isHire ? "ben-hrs-shifted" : "ben-hrs-active") + '">';
    for (const row of r.rows) {
      const center = cx(row.t);
      if (row.planHours > 0) {
        const ph = Math.max(2, BOT_BOT - yH(row.planHours));
        const tipHP = fill(("{y} planned freed time: {h} hours."), { y: row.y, h: fmt(row.planHours) });
        svg += '<rect class="ben-hrs-plan" x="' + n1(center - BW - 1) + '" y="' + n1(yH(row.planHours)) + '" width="' + BW + '" height="' + n1(ph) +
          '" rx="2" tabindex="-1" role="img" aria-label="' + esc(tipHP) + '" data-tip="' + esc(tipHP) + '"/>';
      }
      if (row.regHours !== null && row.regHours > 0 && row.regHoursMeasured) {
        const rh = Math.max(2, BOT_BOT - yH(row.regHours));
        const tipHM = fill(("{y} measured freed time: {h} hours."), { y: row.y, h: fmt(row.regHours) });
        svg += '<rect class="ben-hrs-meas" x="' + n1(center + 1) + '" y="' + n1(yH(row.regHours)) + '" width="' + BW + '" height="' + n1(rh) +
          '" rx="2" tabindex="-1" role="img" aria-label="' + esc(tipHM) + '" data-tip="' + esc(tipHM) + '"/>';
      }
    }
    svg += "</g>";
    const row2028 = r.rows[2];
    if (row2028.regHours !== null && !row2028.regHoursMeasured) {
      const center = cx(2);
      const uh = Math.max(2, BOT_BOT - yH(row2028.regHours));
      const tipHU = fill(("{y}: {h} hours are estimated, not measured, and do not count as realised."), { y: 2028, h: fmt(row2028.regHours) });
      svg += '<rect class="ben-hrs-unmeas" x="' + n1(center + 1) + '" y="' + n1(yH(row2028.regHours)) + '" width="' + BW + '" height="' + n1(uh) +
        '" rx="2" tabindex="-1" role="img" aria-label="' + esc(tipHU) + '" data-tip="' + esc(tipHU) + '"/>' +
        '<text class="ben-unmeas-lbl" x="' + n1(center) + '" y="' + n1(Math.min(yH(row2028.regHours), yH(row2028.planHours)) - 6) + '" text-anchor="middle">' + esc(("not measured")) + "</text>";
    }
    const H = BOT_BOT + (compact ? 8 : 18);
    return '<div class="chart-frame" data-tip-frame>' + (compact ? '<p class="chart-title">' + topTitle + "</p>" : "") +
      '<div class="figure-scroll" tabindex="0" role="region" aria-label="' + esc(("Two panels over 2026 to 2030: budget impact in discounted NOK on top and freed time in hours below")) + '">' +
      '<svg class="figure-svg benefit-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(("Two panels over 2026 to 2030: budget impact in discounted NOK on top and freed time in hours below")) + '">' + svg + "</svg>" +
      '</div><div class="chart-tooltip" role="tooltip" data-tip-box hidden></div></div>' +
      '<p class="figure-note chart-caption">' + esc(("Fixed 2026 kroner. NOK 450 per hour and the real discount rate are assumptions.")) + "</p>";
  }

  function benefitsMarkup(r, withSvg = false, w = 640) {
    if (!r.ok) {
      return {
        status: "",
        out: '<div class="demo-error" role="alert"><p>' + esc(r.error) + "</p></div>",
      };
    }
    const rateTxt = fmt(r.st.rate / 10, 1);
    const status = r.st.use === "kapasitet"
      ? fill(("Real rate {r}%. Planned budget impact (present value): {p} (no budget payback). Through {y}: plan {tp}, recorded {tr}."), { r: rateTxt, p: fmtKr(r.npv.plan), y: r.toDate.lastRegYear, tp: fmtKr(r.toDate.plan), tr: fmtKr(r.toDate.registered) })
      : fill(("Real rate {r}%, assuming reduced spending on hired staff. Planned present value: {p} (positive in {pb}). Through {y}: plan {tp}, recorded {tr}."), { r: rateTxt, p: fmtKr(r.npv.plan), pb: r.payback.plan, y: r.toDate.lastRegYear, tp: fmtKr(r.toDate.plan), tr: fmtKr(r.toDate.registered) });
    const callout = r.st.use === "kapasitet"
      ? '<p class="benefit-callout">' + esc(fill(("Valued time at NOK 450 per hour: {v} total present value including freed time (positive in {pb}). Not a budget saving."), { v: fmtKr(r.npv.valued), pb: r.payback.valued })) + "</p>"
      : '<p class="benefit-callout">' + esc(fill(("Calculated assuming reduced spending on hired staff (NOK 450 per hour). Recorded through {y}: {tr}."), { y: r.toDate.lastRegYear, tr: fmtKr(r.toDate.registered) })) + "</p>";
    const flagHtml = r.flags.length
      ? '<p class="benefit-flag">' + esc(r.flags.join(" ")) + "</p>"
      : "";
    const ledger = '<div class="table-scroll" tabindex="0" role="region" aria-label="' + esc(("Annual ledger for the measure (digital appointment notices, fixed 2026 kroner)")) + '">' +
      '<table id="table-gevinst"><caption>' + esc(("Annual ledger for the measure (digital appointment notices, fixed 2026 kroner)")) + "</caption><thead><tr>" +
      '<th scope="col">' + esc(("Year")) + '</th><th scope="col" class="number">' + esc(("Plan net")) +
      '</th><th scope="col" class="number">' + esc(("Plan discounted")) + '</th><th scope="col" class="number">' + esc(("Recorded net")) +
      '</th><th scope="col" class="number">' + esc(("Recorded discounted")) + "</th></tr></thead><tbody>" +
      r.rows.map((row) => '<tr' + (row.y === r.st.year ? ' class="is-focus-year"' : "") + '><th scope="row">' + row.y +
        '</th><td class="number">' + esc(fmtKr(row.planNet)) + '</td><td class="number">' + esc(fmtKr(row.planDisc)) +
        '</td><td class="number">' + esc(fmtKr(row.regNet)) + '</td><td class="number">' + esc(fmtKr(row.regDisc)) + "</td></tr>").join("") +
      '<tr class="sum-row"><th scope="row">' + esc(("Present value / to date")) + '</th><td></td><td class="number">' + esc(fmtKr(r.npv.plan)) +
      '</td><td></td><td class="number">' + esc(fill(("{v} (through {y})"), { v: fmtKr(r.toDate.registered), y: r.toDate.lastRegYear })) + "</td></tr></tbody></table></div>";
    const linesCap = fill(("Benefit lines in {y}"), { y: r.st.year });
    const linesTbl = '<div class="table-scroll" tabindex="0" role="region" aria-label="' + esc(linesCap) + '">' +
      '<table><caption>' + esc(linesCap) + "</caption><thead><tr>" +
      '<th scope="col">' + esc(("Line")) + '</th><th scope="col">' + esc(("Type")) +
      '</th><th scope="col" class="number">' + esc(("Plan")) + '</th><th scope="col" class="number">' + esc(("Recorded")) +
      '</th><th scope="col">' + esc(("Status")) + "</th></tr></thead><tbody>" +
      r.lines.map((l) => '<tr><th scope="row">' + esc(l.name) + "</th><td>" + esc(l.type) +
        '</td><td class="number">' + esc(l.plan) + '</td><td class="number">' + esc(l.reg) + "</td><td>" + esc(l.status) + "</td></tr>").join("") +
      "</tbody></table></div>";
    return {
      status,
      // Without the chart, its caption still says which figures are assumptions.
      out: (withSvg ? benefitsSvgHtml(r, w) : '<p class="figure-note">' + esc(("Fixed 2026 kroner. NOK 450 per hour and the real discount rate are assumptions.")) + "</p>") + callout + flagHtml + ledger + linesTbl,
    };
  }

  function mount(section) {
    const panel = section.querySelector("[data-benefit-panel]");
    const out = section.querySelector("[data-benefit-out]");
    const status = section.querySelector("[data-benefit-status]");
    const range = panel.querySelector("input[type=range]");
    const rateOut = panel.querySelector("[data-benefit-rate]");
    let st = { ...DEFAULTS };
    // Opened from the front-page check: start with the same fault switched on and arrive at its stop message.
    if (root.R8Arrive(() => section.querySelector(".demo-error"), panel.querySelector('[data-use="besparelse"]'))) st.use = "besparelse";

    // The figure takes the width of its slot and is drawn again when that width changes.
    let width = root.R8Fit(out, (w) => { width = w; render(); });
    const render = () => {
      const r = benefitPlan(st);
      const m = benefitsMarkup(r, true, width);
      out.innerHTML = m.out;
      status.textContent = m.status;
      const frame = out.querySelector("[data-tip-frame]");
      if (frame && root.R8Tip) root.R8Tip.attach(frame);
      const rateTxt = fill(("{v}%"), { v: fmt(st.rate / 10, 1) });
      range.value = String(st.rate);
      range.setAttribute("aria-valuetext", rateTxt);
      if (rateOut) rateOut.textContent = rateTxt;
      for (const b of panel.querySelectorAll("[data-use]")) b.setAttribute("aria-pressed", String(b.dataset.use === st.use));
      for (const b of panel.querySelectorAll("[data-year]")) b.setAttribute("aria-pressed", String(Number(b.dataset.year) === st.year));
    };

    range.addEventListener("input", () => {
      st.rate = Number(range.value);
      render();
    });
    section.addEventListener("click", (event) => {
      const yNode = event.target.closest("[data-pick-year]");
      if (yNode && out.contains(yNode)) {
        st.year = Number(yNode.getAttribute("data-pick-year"));
        render();
        return;
      }
      const b = event.target.closest("button");
      if (!b || !panel.contains(b)) return;
      if (b.dataset.use) st.use = b.dataset.use;
      else if (b.dataset.year) st.year = Number(b.dataset.year);
      else if (b.hasAttribute("data-benefit-reset")) st = { ...DEFAULTS };
      else return;
      render();
    });

    panel.hidden = false;
    render();
  }

  return { DEFAULTS, YEARS, PLAN, REAL, HOUR_RATE, benefitPlan, benefitsMarkup, mount };
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = create(require("../runtime-copy.cjs").nb.benefits, require("./fmt.js").fmt);
  module.exports.create = create;
} else {
  root.R8Benefits = create({}, root.R8Fmt);
  const sec = document.querySelector("[data-benefits]");
  if (sec) root.R8Benefits.mount(sec);
}
})(typeof window !== "undefined" ? window : globalThis);
