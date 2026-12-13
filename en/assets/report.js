/*Synthetic report selection and proportional-width absence Mekko.*/ (function (root) {
"use strict";
// Only bi loads this file. One filter context, an organisation node and a month, is applied to four fictitious
// fact tables the way the semantic model's measures read them. A measure without rows stays BLANK, never 0.
function create(copy, fmt) {
  const ORG = [["110001", "SYN-A1", "A"], ["110002", "SYN-A2", "A"], ["120001", "SYN-B1", "B"], ["120002", "SYN-B2", "B"]];
  const NODES = ["alle", "A", "SYN-A1", "SYN-A2", "B", "SYN-B1", "SYN-B2"];
  const MONTHS = ["2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12"];
  // "Today" in the example, so the page never depends on the reader's clock.
  const TODAY = "2026-01";
  // fact_finans in thousand kroner, [BUD_PER, REGN_PER] per month. IB holds January to June as [BUD, REGN]; UB is IB plus the running sum.
  const FIN = {
    "110001": [[4200, 4310], [4200, 4150], [4250, 4380], [4250, 4240], [4250, 4410], [4300, 4520]],
    "110002": [[1100, 1040], [1100, 1120], [1120, 1090], [1120, 1170], [1120, 1100], [1150, 1210]],
    "120001": [[3100, 3020], [3100, 3180], [3150, 3060], [3150, 3120], [3150, 3290], [3200, 3150]],
    "120002": [[1800, 1760], [1800, 1850], [1820, 1790], [1820, 1880], [1820, 1810], [1850, 1930]],
  };
  const IB = { "110001": [25200, 25740], "110002": [6600, 6480], "120001": [18600, 18350], "120002": [10800, 10920] };
  // fact_aarsverk in hundredths of a monthly FTE: rows with internal funding, and external rows that Sum mv leaves out.
  const MV = {
    "110001": [4150, 4160, 4180, 4170, 4180, 4200], "110002": [600, 600, 610, 610, 610, 620],
    "120001": [2770, 2780, 2790, 2790, 2790, 2800], "120002": [1390, 1390, 1395, 1395, 1395, 1400],
  };
  const EXT = {
    "110001": [210, 210, 210, 210, 210, 210], "110002": [0, 0, 0, 0, 0, 0],
    "120001": [140, 140, 140, 140, 140, 140], "120002": [0, 0, 0, 0, 0, 0],
  };
  // fact_fravær [sickness MV, MV nevner] in hundredths, July to November: no December rows yet.
  const SF = {
    "110001": [[189, 4150], [168, 4160], [210, 4200], [231, 4190], [231, 4200]],
    "110002": [[96, 600], [108, 600], [120, 600], [126, 610], [132, 600]],
    "120001": [[196, 2780], [182, 2790], [224, 2800], [238, 2790], [252, 2800]],
    "120002": [[70, 1400], [63, 1390], [84, 1400], [91, 1395], [98, 1400]],
  };
  // DRG points in tenths, [budget, result]. The budget table has December; the result table does not.
  const DRG = {
    "110001": [[1500, 1462], [1500, 1531], [1550, 1588], [1550, 1497], [1550, 1610], [1500, null]],
    "110002": [[300, 288], [300, 315], [310, 296], [310, 322], [310, 305], [300, null]],
    "120001": [[1100, 1121], [1100, 1068], [1150, 1172], [1150, 1140], [1150, 1196], [1100, null]],
    "120002": [[600, 611], [600, 587], [620, 640], [620, 598], [620, 631], [600, null]],
  };
  const SOURCES = [["fact_finans", FIN], ["fact_aarsverk", MV], ["fact_fravær", SF], ["fact_drg res NY", DRG, (r) => r[1] !== null]];
  const has = (table, k, j, test) => j < table[k].length && (!test || test(table[k][j]));
  const LATEST = Object.fromEntries(SOURCES.map(([name, table, test]) => [name, MONTHS[Math.max(...ORG.map(([k]) => MONTHS.findLastIndex((_, j) => has(table, k, j, test))))]]));
  // siste_oppdaterte_periode_yyyymm: the earliest of the latest periods in finance, FTEs and absence, never after today.
  const COMMON = [LATEST.fact_finans, LATEST.fact_aarsverk, LATEST["fact_fravær"], TODAY].sort()[0];
  // siste_dato_sf = MIN(EOMONTH(latest absence date, −2), latest absence date for the selection). The calendar choice plays no part.
  const shift = (ym, n) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5) - 1 + n, 1)).toISOString().slice(0, 7);
  const endOf = (ym) => ym + "-" + new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate();
  const SF_MONTH = [shift(LATEST["fact_fravær"], -2), LATEST["fact_fravær"]].sort()[0];
  const DEFAULTS = Object.freeze({ org: "alle", mnd: COMMON, snitt: "", dobbel: "" });
  // The worked example the bi case opener describes; the build reads its numbers from the same state.
  const PRESETS = Object.freeze({ clinicA: Object.freeze({ org: "A", mnd: "2025-09", snitt: "1", dobbel: "" }) });

  function report(state = {}) {
    const raw = { ...DEFAULTS, ...state };
    const org = NODES.includes(raw.org) ? raw.org : DEFAULTS.org;
    const mnd = MONTHS.includes(raw.mnd) ? raw.mnd : DEFAULTS.mnd;
    const snitt = raw.snitt === "1" || raw.snitt === true ? "1" : "";
    const dobbel = raw.dobbel === "1" || raw.dobbel === true ? "1" : "";
    const s = { org, mnd, snitt, dobbel };
    const i = MONTHS.indexOf(mnd);
    const keys = ORG.filter(([, unit, clinic]) => org === "alle" || org === clinic || org === unit).map(([k]) => k);
    const base = { s, i, keys, common: COMMON, sfMonth: SF_MONTH };
    // A key that occurs twice on the one side of a relationship stops the refresh before any measure is evaluated.
    if (dobbel) return { ...base, ok: false };
    const sum = (f, ks = keys) => ks.reduce((a, k) => a + f(k), 0);
    const ub = (c) => sum((k) => IB[k][c] + FIN[k].slice(0, i + 1).reduce((a, r) => a + r[c], 0));
    // The Økonomi figure: six months of [BUD_PER, REGN_PER] summed over the keys, and avvik_ub after each month.
    const ibBud = sum((k) => IB[k][0]), ibRegn = sum((k) => IB[k][1]);
    let run = ibBud - ibRegn;
    const months = MONTHS.map((_, j) => {
      const bud = sum((k) => FIN[k][j][0]), regn = sum((k) => FIN[k][j][1]);
      run += bud - regn;
      return { bud, regn, per: bud - regn, ub: run };
    });
    const sfKeys = keys.filter((k) => has(SF, k, i));
    const resKeys = keys.filter((k) => has(DRG, k, i, (r) => r[1] !== null));
    const sick = sfKeys.length ? sum((k) => SF[k][i][0], sfKeys) : null;
    const nevner = sfKeys.length ? sum((k) => SF[k][i][1], sfKeys) : null;
    const rate = sick === null || !nevner ? null : sick / nevner;
    const mean = sfKeys.length ? sum((k) => SF[k][i][0] / SF[k][i][1], sfKeys) / sfKeys.length : null;
    // The gap comes from the unrounded rates: 10,88 minus 7,92 would say 2,96, the exact gap is 2,95.
    const gapPp = rate === null || mean === null ? null : (mean - rate) * 100;
    const maxSfIdx = Math.max(...keys.map((k) => MONTHS.findLastIndex((_, j) => has(SF, k, j))));
    const maxMonth = MONTHS[maxSfIdx];
    const res = resKeys.length ? sum((k) => DRG[k][i][1], resKeys) : null;
    const bud = sum((k) => DRG[k][i][0]);
    return {
      ...base,
      ok: true,
      fin: { bud: sum((k) => FIN[k][i][0]), regn: sum((k) => FIN[k][i][1]), budUb: ub(0), regnUb: ub(1),
        ib: { bud: ibBud, regn: ibRegn, diff: ibBud - ibRegn }, months },
      mv: { rows: keys.length + keys.filter((k) => EXT[k][i]).length, int: sum((k) => MV[k][i]), ext: sum((k) => EXT[k][i]) },
      sf: { rows: sfKeys.length, sick, nevner, rate, mean, gapPp, maxMonth, last: sum((k) => SF[k][MONTHS.indexOf(SF_MONTH)][0]) },
      drg: { rows: resKeys.length, budRows: keys.length, res, bud, diff: res === null ? null : res - bud },
    };
  }

  // Mekko: each unit is a bar whose width is its share of MV nevner and whose height is its rate, so the area is its sickness MV.
  function mekkoData(r) {
    if (!r.ok || r.sf.rate === null || !r.sf.nevner) return { show: false, reason: !r.ok ? "fault" : "blank", units: [], gapPp: null };
    const units = r.keys.filter((k) => has(SF, k, r.i)).map((k) => {
      const [, name] = ORG.find(([id]) => id === k);
      const [sick, nevner] = SF[k][r.i];
      return {
        key: k,
        id: name,
        short: name.replace("SYN-", ""),
        sick,
        nevner,
        widthShare: nevner / r.sf.nevner,
        rate: sick / nevner,
      };
    });
    if (units.length < 2) return { show: false, reason: "single", units, gapPp: 0 };
    return { show: true, reason: "ok", units, totalNevner: r.sf.nevner, rate: r.sf.rate, mean: r.sf.mean, gapPp: r.sf.gapPp };
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
  const signed = (v, dp = 0) => (v > 0 ? "+" : "") + fmt(v, dp);
  // Snapped to six decimals first, so a rate such as 10,875 % rounds the same way in every engine.
  const pct = (x) => fill(("{v}%"), { v: fmt(Math.round(x * 1e6) / 1e4, 2) });
  const pct1 = (x) => fill(("{v}%"), { v: fmt(Math.round(x * 1e5) / 1e3, 1) });
  const signedPp = (pp) => {
    // Snapped like pct(), then rounded half away from zero: 5,625 shows as 5,63 in every engine.
    const mag = Math.round(Math.round(Math.abs(pp) * 1e6) / 1e4) / 100;
    const snapped = pp < 0 ? -mag : mag;
    return (snapped > 0 ? "+" : "") + fmt(snapped, 2);
  };
  const orgName = (node) => (node === "alle" ? ("Demohelse") : node.length === 1 ? ("Division ") + "SYN-" + node : node);
  const monthName = (i) => (["July","August","September","October","November","December"])[i] + " 2025";
  const code = (s) => "<code>" + s + "</code>";
  const dax = (name, id) => '<a href="#dax-' + id + '">' + code(name) + "</a>";
  const n1 = (v) => Math.round(v * 10) / 10;

  // w is the width of the card the figure sits in. Below the natural 640 px the figure is drawn at that width (never
  // under 220 px): the axis sentence goes under it, and a rate label is left to the key when it would touch its bar's
  // edges, another bar, another label or the plot's edge. Its width is estimated from its digits, so nb and en keep
  // the same labels.
  function mekkoHtml(r, w = 640) {
    const md = mekkoData(r);
    if (md.reason === "blank" || md.reason === "fault") return "";
    if (md.reason === "single") return '<p class="figure-note mekko-single">' + esc(("One cost centre selected: no weighting across units to show.")) + "</p>";
    const compact = w < 640;
    const W = compact ? Math.max(220, Math.floor(w)) : 640, H = compact ? 184 : 206;
    const X0 = compact ? 34 : 52, PLOT_W = compact ? W - 86 : 496, Y_TOP = 28, PLOT_H = 130, Y_BOT = Y_TOP + PLOT_H, Y_MAX = 0.25;
    const yOf = (rate) => Y_BOT - (rate / Y_MAX) * PLOT_H;
    let svg = "";
    for (const tick of [0, 0.1, 0.2]) {
      const y = n1(yOf(tick));
      svg += '<line class="mekko-grid" x1="' + X0 + '" y1="' + y + '" x2="' + (X0 + PLOT_W) + '" y2="' + y + '"/>' +
        '<text class="muted mekko-tick" x="' + (X0 - 6) + '" y="' + n1(y + 4) + '" text-anchor="end">' + esc(fill(("{v}%"), { v: fmt(tick * 100, 0) })) + "</text>";
    }
    const yPool = yOf(md.rate);
    const showMean = r.s.snitt === "1" && md.mean !== null;
    const yMean = showMean ? yOf(md.mean) : null;
    // A rate label sits above its bar, inside it, or above both reference lines: the first spot that no line crosses.
    const refLines = showMean ? [yPool, yMean] : [yPool];
    const clear = (y) => refLines.every((l) => l < y - 13 || l > y + 3);
    let yPoolLbl = yPool;
    let yMeanLbl = yMean;
    if (showMean && Math.abs(yMean - yPool) < 15) {
      const mid = (yPool + yMean) / 2;
      if (yPool <= yMean) { yPoolLbl = mid - 8; yMeanLbl = mid + 8; }
      else { yMeanLbl = mid - 8; yPoolLbl = mid + 8; }
    }
    let x = X0;
    const bars = md.units.map((u) => {
      const bw = u.widthShare * PLOT_W, bh = (u.rate / Y_MAX) * PLOT_H, by = Y_BOT - bh, bx = x;
      x += bw;
      const above = Math.max(16, by - 6), inside = by + 16;
      const labelY = [above, ...(bh >= 22 ? [inside] : []), Math.min(...refLines) - 6].find(clear) ?? above;
      return { bx, bw, bh, by, cx: n1(bx + bw / 2), labelY, inside: labelY === inside };
    });
    // Text boxes 2 px clear of everything: a label inside its bar fits between the bar's edges; any other label clears
    // the figure's edges, the other bars, the axis and line labels, and the rate labels kept before it.
    const kept = [
      ...[0, 0.1, 0.2].map((tick) => [0, yOf(tick) - 7, X0 - 4, yOf(tick) + 7]),
      ...(showMean ? [yPoolLbl, yMeanLbl] : [yPoolLbl]).map((y) => [X0 + PLOT_W + 4, y - 7, W, y + 7]),
    ];
    const showRate = bars.map((b, i) => {
      if (!compact) return true;
      const half = (6.2 * pct1(md.units[i].rate).replace(/\D/g, "").length + 15.5) / 2 + 2;
      const box = [b.cx - half, b.labelY - 11, b.cx + half, b.labelY + 3];
      const hits = ([l, t, rr, bt]) => box[0] < rr && l < box[2] && box[1] < bt && t < box[3];
      const fits = b.inside ? 2 * half <= b.bw
        : box[0] >= 0 && box[2] <= W && !kept.some(hits) && !bars.some((o) => o !== b && hits([o.bx, o.by, o.bx + o.bw, Y_BOT]));
      if (fits) kept.push(box);
      return fits;
    });
    const keyItems = [];
    md.units.forEach((u, i) => {
      const { bx, bw, bh, by, cx, labelY } = bars[i];
      const vals = { s: fmt(u.sick / 100, 2), n: fmt(u.nevner / 100, 2), r: pct(u.rate), w: pct1(u.widthShare) };
      const tip = fill(("{u}: {s} / {n} MV = {r} ({w} of the base)."), { u: u.id, ...vals });
      svg += '<rect class="mekko-bar" x="' + n1(bx) + '" y="' + n1(by) + '" width="' + n1(bw) + '" height="' + n1(bh) +
        '" role="img" aria-label="' + esc(tip) + '" data-tip="' + esc(tip) + '"/>' +
        (showRate[i] ? '<text class="mekko-rate" x="' + cx + '" y="' + n1(labelY) + '" text-anchor="middle">' + esc(pct1(u.rate)) + "</text>" : "") +
        '<text class="strong mekko-unit" x="' + cx + '" y="175" text-anchor="middle">' + esc(u.short) + "</text>";
      keyItems.push("<li><strong>" + esc(u.id) + "</strong> " + (["{s} / {n} MV =","{r}","({w} of the base)"]).map((t) => "<span>" + esc(fill(t, vals)) + "</span>").join(" ") + "</li>");
    });
    svg += '<line class="mekko-halo" x1="' + X0 + '" y1="' + n1(yPool) + '" x2="' + (X0 + PLOT_W) + '" y2="' + n1(yPool) + '"/>' +
      '<line class="mekko-pool" x1="' + X0 + '" y1="' + n1(yPool) + '" x2="' + (X0 + PLOT_W) + '" y2="' + n1(yPool) + '"/>' +
      '<text class="mekko-lbl-pool" x="' + (X0 + PLOT_W + 6) + '" y="' + n1(yPoolLbl + 4) + '">' + esc(pct(md.rate)) + "</text>";
    if (showMean) {
      svg += '<line class="mekko-halo" x1="' + X0 + '" y1="' + n1(yMean) + '" x2="' + (X0 + PLOT_W) + '" y2="' + n1(yMean) + '"/>' +
        '<line class="mekko-mean" x1="' + X0 + '" y1="' + n1(yMean) + '" x2="' + (X0 + PLOT_W) + '" y2="' + n1(yMean) + '"/>' +
        '<text class="mekko-lbl-mean" x="' + (X0 + PLOT_W + 6) + '" y="' + n1(yMeanLbl + 4) + '">' + esc(pct(md.mean)) + "</text>";
    }
    const axis = esc(fill(("Width = share of total MV nevner (100% = {mv} MV)"), { mv: fmt(md.totalNevner / 100, 2) }));
    if (!compact) svg += '<text class="muted mekko-axis" x="' + n1(X0 + PLOT_W / 2) + '" y="198" text-anchor="middle">' + axis + "</text>";
    const gapBanner = showMean
      ? '<p class="mekko-gap">' + esc(fill(("Mean of unit percentages: {m} ({g} percentage points against pooled rate {p})."), { m: pct(md.mean), g: signedPp(md.gapPp), p: pct(md.rate) })) + "</p>"
      : "";
    return '<div class="chart-frame" data-tip-frame><div class="figure-scroll" tabindex="0" role="region" aria-label="' + esc(("Mekko chart of sickness absence: width is MV nevner and height is absence percentage")) + '">' +
      '<svg class="figure-svg mekko-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(("Mekko chart of sickness absence: width is MV nevner and height is absence percentage")) + '">' + svg + "</svg>" +
      '</div><div class="chart-tooltip" role="tooltip" data-tip-box hidden></div></div>' +
      (compact ? '<p class="figure-note mekko-axis-note">' + axis + "</p>" : "") + gapBanner + '<ul class="mekko-key">' + keyItems.join("") + "</ul>" +
      '<p class="figure-note chart-caption">' + esc(("Height is absence percentage, and area represents sickness absence MV.")) + "</p>";
  }

  // Økonomi: a variance bridge on one scale in thousand kroner, drawn at its slot's width (222 to 640 px). Column 0
  // runs from 0 to the January to June variance; column k from the accumulated variance before month k to avvik_ub
  // after it. A label sits at the end its bar moved to: above a bar that went up, under one that went down.
  function finHtml(r, w = 222) {
    const { months, ib } = r.fin;
    const W = Math.max(222, Math.min(640, Math.floor(w)));
    // Seven columns: the opening one is one and a half months wide, so its label fits even at 222 px.
    const U = W / 7.5, BAR = Math.min(36, Math.round(U * 0.56));
    const x0 = (k) => (k ? 1.5 + (k - 1) : 0) * U, cx = (k) => n1(k ? x0(k) + U / 2 : 0.75 * U);
    // The opening label takes one line when its column is 75 px or wider, two below that.
    const one = 1.5 * U >= 75;
    // Rows: the accumulated label (to 18), room for a label over the highest bar, the plot, room for a label under
    // the lowest bar, then the month names.
    const PT = 40, PH = W >= 420 ? 170 : 128, PB = PT + PH, AX = PB + 24 + 12, H = AX + (one ? 5 : 19);
    const cols = [ib.diff, ...months.map((m) => m.per)].map((per, k) => {
      const to = k ? months[k - 1].ub : ib.diff;
      return { per, from: to - per, to, cx: cx(k), sel: k === r.i + 1 };
    });
    const lo = Math.min(0, ...cols.map((c) => c.to)), hi = Math.max(0, ...cols.map((c) => c.to));
    const y = (v) => n1(PT + ((hi - v) / (hi - lo)) * PH);
    const y0 = y(0);
    let svg = '<rect class="fin-sel" x="' + n1(x0(r.i + 1)) + '" y="0" width="' + n1(U) + '" height="' + H + '"/>' +
      '<line class="fin-zero" x1="0" y1="' + y0 + '" x2="' + W + '" y2="' + y0 + '"/>' +
      '<text class="muted" x="' + (W - 2) + '" y="' + n1(lo === 0 ? y0 + 15 : y0 - 6) + '" text-anchor="end">' + esc(("0 = on budget")) + "</text>";
    cols.forEach((c, k) => {
      if (k < 6) svg += '<line class="fin-link" x1="' + n1(c.cx + BAR / 2) + '" y1="' + y(c.to) + '" x2="' + n1(cols[k + 1].cx - BAR / 2) + '" y2="' + y(c.to) + '"/>';
      svg += '<rect class="fin-bar ' + (c.per < 0 ? "fin-down" : "fin-up") + (c.sel ? " is-sel" : "") + '" x="' + n1(c.cx - BAR / 2) + '" y="' + Math.min(y(c.from), y(c.to)) +
        '" width="' + BAR + '" height="' + Math.max(1, n1(Math.abs(y(c.from) - y(c.to)))) + '"/>' +
        "<text" + (c.sel ? ' class="strong"' : "") + ' x="' + c.cx + '" y="' + n1(c.per < 0 ? y(c.to) + 15 : y(c.to) - 6) + '" text-anchor="middle">' + esc(signed(c.per)) + "</text>";
      const name = k ? [(["Jul","Aug","Sep","Oct","Nov","Dec"])[k - 1]] : one ? [(["Jan to","Jun"]).join(" ")] : (["Jan to","Jun"]);
      svg += '<text class="' + (c.sel ? "strong" : "muted") + '" x="' + c.cx + '" y="' + AX + '" text-anchor="middle">' +
        name.map((t, l) => '<tspan x="' + c.cx + '"' + (l ? ' dy="14"' : "") + ">" + esc(t) + "</tspan>").join("") + "</text>";
    });
    // The accumulated variance after the selected month, over its column, kept inside the figure.
    const acc = fill(("Accumulated {v}"), { v: signed(months[r.i].ub) }), half = acc.length * 3.4;
    svg += '<text class="strong" x="' + n1(Math.min(W - half, Math.max(half, cols[r.i + 1].cx))) + '" y="13" text-anchor="middle">' + esc(acc) + "</text>";
    const label = fill(("Variance by month for {o}: January to June combined, then July to December 2025. Accumulated variance up to and including {m}: {v}."), { o: orgName(r.s.org), m: (["July","August","September","October","November","December"])[r.i], v: fill(("NOK {v} thousand"), { v: signed(months[r.i].ub) }) });
    return '<svg class="figure-svg fin-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(label) + '">' + svg + "</svg>" +
      '<p class="figure-note chart-caption">' + esc(("Each bar runs from the accumulated variance before the month to the accumulated variance after it, and the figure at the bar is the variance for the period. All figures are in NOK thousand.")) + "</p>";
  }
  // The same numbers as a table, beside the figure from 900 px, under it on a phone; in a narrow card each month takes two lines (style.css).
  function finTable(r) {
    const { months, ib } = r.fin;
    const row = (head, cells, sel) => "<tr" + (sel ? ' class="is-selected"' : "") + '><th scope="row">' + head + "</th>" + cells.map((c) => '<td class="number">' + c + "</td>").join("") + "</tr>";
    return '<div class="table-scroll" tabindex="0" role="region" aria-label="' + esc(("By month, NOK thousand")) + '"><table class="fin-table"><caption>' + esc(("By month, NOK thousand")) + "</caption><thead><tr>" +
      [("Month"), ("Budget"), ("Actuals"), ("Variance for the period"), ("Accumulated variance")].map((h, j) => '<th scope="col"' + (j ? ' class="number"' : "") + ">" + esc(h) + "</th>").join("") + "</tr></thead><tbody>" +
      row(esc(("January to June")), [fmt(ib.bud), fmt(ib.regn), "", signed(ib.diff)]) +
      months.map((m, j) => row(esc((["Jul","Aug","Sep","Oct","Nov","Dec"])[j]), [fmt(m.bud), fmt(m.regn), signed(m.per), signed(m.ub)], j === r.i)).join("") + "</tbody></table></div>";
  }

  function reportMarkup(r, withMekko = false, mekkoW = 640, finW = 222) {
    const status = fill(("Filter: {o}, {m}. {n}."), { o: orgName(r.s.org), m: monthName(r.i), n: r.keys.length === 1 ? ("1 cost centre") : fill(("{n} cost centres"), { n: r.keys.length }) });
    if (!r.ok) return { status, out: '<div class="demo-error report-diag" role="alert"><p>' + ("Power BI rejects the refresh. Cost centre 110002 occurs twice in dim_org, and a key on the one side of a relationship must be unique. Otherwise totals could be counted twice.") + "</p><p>" + ("None of the four measures is calculated until the key is unique again.") + "</p></div>" };
    const kr = (v) => fill(("NOK {v} thousand"), { v: signed(v) });
    // The title sits outside the table, so it stays in place when the table scrolls sideways on a narrow screen.
    const calendar = '<p class="cal-title" id="bi-kalender">' + ("Which months each fact table has data for") + '</p><div class="table-scroll" tabindex="0" role="region" aria-labelledby="bi-kalender"><table id="table-bi" class="fresh-cal" aria-labelledby="bi-kalender"><thead><tr><th scope="col">' + ("Fact table") + "</th>" +
      MONTHS.map((m, j) => '<th scope="col"' + (j === r.i ? ' class="is-selected"' : "") + ">" + (["Jul","Aug","Sep","Oct","Nov","Dec"])[j] +
        (m === COMMON ? '<span class="cal-mark">' + ("common latest period") + "</span>" : "") + "</th>").join("") +
      "</tr></thead><tbody>" +
      // On a narrow phone the names may break after "fact_"; on any phone one key line under the table carries the two in-cell marks.
      SOURCES.map(([name, table, test]) => '<tr><th scope="row">' + name.replace("_", "_<wbr>") + "</th>" + MONTHS.map((m, j) => {
        const on = r.keys.some((k) => has(table, k, j, test));
        return '<td class="' + (on ? "on" : "off") + (j === r.i ? " is-selected" : "") + '">' + (on ? '<span class="visually-hidden">' + ("data") + "</span>" : ("none")) +
          (table === SF && m === SF_MONTH ? '<span class="cal-mark">siste_dato_sf</span>' : "") + "</td>";
      }).join("") + "</tr>").join("") + "</tbody></table>" +
      '<p class="figure-note cal-marks">' + fill(("The common latest period is {c}. siste_dato_sf falls in {s}."), { c: monthName(MONTHS.indexOf(COMMON)), s: monthName(MONTHS.indexOf(SF_MONTH)) }) + "</p></div>" +
      '<p class="figure-note">' + fill(("In the model, the common latest period is the latest month for which fact_finans, fact_aarsverk and fact_fravær all have data, never later than the current month (January 2026 in the example). The selection starts there. The measure {measure} writes it as {p}."), { p: COMMON.replace("-", ""), measure: dax("siste_oppdaterte_periode_yyyymm", "siste-oppdaterte-periode-yyyymm") }) + "</p>";
    const trace = (table, rows, lines, measures, star) => '<details class="kpi-trace"><summary>' + ("How the figure was calculated") + "</summary><ul><li>" +
      fill(("The filter runs from dim_org and dim_kalender to {t}: cost centre {k}, month {m}."), { t: code(table), k: r.keys.join(", "), m: r.s.mnd }) + "</li>" + rows.map((x) => "<li>" + x + "</li>").join("") +
      lines.map((x) => "<li>" + code(x) + "</li>").join("") + "</ul><p>" + ("The measures in the model:") + " " + measures.map(([name, id]) => dax(name, id)).join(", ") +
      ". " + ("The table in the star schema:") + ' <a href="#bi-tabell-' + star + '">' + code(table) + "</a>.</p></details>";
    const rowLine = (t, n) => fill(("Rows in {t} after the filter: {n}."), { t: code(t), n });
    const card = (title, value, measure, notes, details, extraClass = "", visual = "") =>
      '<article class="kpi-card' + (extraClass ? " " + extraClass : "") + '"><h4>' + title + '</h4><p class="kpi-value">' + value +
      '</p><p class="kpi-measure">' + code(measure) + ", " + monthName(r.i) + "</p>" + visual + notes.map((x) => "<p>" + x + "</p>").join("") + details + "</article>";
    const blank = '<span class="kpi-blank">' + ("No data for this selection") + " · " + ("BLANK") + "</span>";
    const { fin, mv, sf, drg } = r;
    const per = fin.bud - fin.regn, ubDiff = fin.budUb - fin.regnUb;
    const finance = card(("Finance"), kr(per), "avvik_per", [("Budget minus actuals. Negative means actuals are higher than the budget."), fill(("Accumulated up to and including {m} (avvik_ub): {v}."), { m: (["July","August","September","October","November","December"])[r.i], v: kr(ubDiff) })],
      trace("fact_finans", [rowLine("fact_finans", r.keys.length)],
        ["avvik_per = SUM(BUD_PER) \u2212 SUM(REGN_PER) = " + fmt(fin.bud) + " \u2212 " + fmt(fin.regn) + " = " + signed(per),
          "avvik_ub = SUM(BUD_UB) \u2212 SUM(REGN_UB) = " + fmt(fin.budUb) + " \u2212 " + fmt(fin.regnUb) + " = " + signed(ubDiff)],
        [["avvik_per", "avvik-per"], ["avvik_ub", "avvik-ub"]], "fact-finans"),
      "kpi-card--wide", '<div class="fin-viz"><div class="viz-slot fin-fig" data-bi-fin>' + finHtml(r, finW) + "</div>" + finTable(r) + "</div>");
    const staff = card(("Staffing"), fill(("{v} monthly FTEs"), { v: fmt(mv.int / 100, 2) }), "Sum mv",
      [mv.ext ? fill(("Only rows with Finansiering = \"01 - Int fin\". With external funding the total would have been {v}."), { v: fmt((mv.int + mv.ext) / 100, 2) }) : ("Only rows with Finansiering = \"01 - Int fin\". The selection has no rows with external funding.")],
      trace("fact_aarsverk", [fill(("Rows in {t} after the filter: {n}, of which {k} with internal funding."), { t: code("fact_aarsverk"), n: mv.rows, k: r.keys.length })],
        ['Sum mv = CALCULATE(SUM(MV), Finansiering = "01 - Int fin") = ' + fmt(mv.int / 100, 2)], [["Sum mv", "sum-mv"]], "fact-aarsverk"));
    const sfNotes = [
      sf.rate === null ? fill(("fact_fravær has no rows for {m}, so the percentage is blank, not 0."), { m: monthName(r.i) }) : ("The percentage is sickness absence divided by MV nevner, summed over the cost centres before dividing."),
      fill(("The card shows the month you have chosen. Absence data runs to {l}, but the latest valid absence month is {s} (siste_dato_sf). Sickness absence in {s}: {v} monthly FTEs."), { l: (["July","August","September","October","November","December"])[MONTHS.indexOf(LATEST["fact_fravær"])], s: (["July","August","September","October","November","December"])[MONTHS.indexOf(SF_MONTH)], v: fmt(sf.last / 100, 2) }),
    ];
    if (r.s.snitt && sf.mean !== null && (!withMekko || r.keys.length < 2)) sfNotes.push(fill(("Mean of unit percentages: {v}. The mean gives each unit equal weight, however many monthly FTEs it has."), { v: pct(sf.mean) }));
    const absence = card(("Sickness absence"), sf.rate === null ? blank : pct(sf.rate), "Sykefravær prosent", sfNotes,
      trace("fact_fravær", [rowLine("fact_fravær", sf.rows)],
        ["Sykefravær prosent = DIVIDE([sykefravær MV], [MV nevner]) = " + (sf.rate === null ? "BLANK" : fmt(sf.sick / 100, 2) + " / " + fmt(sf.nevner / 100, 2) + " = " + pct(sf.rate)),
          "siste_dato_sf = MIN(EOMONTH(" + endOf(LATEST["fact_fravær"]) + ", \u22122), " + endOf(sf.maxMonth) + ") = " + endOf(SF_MONTH),
          "sykefravær_MV_siste_maaned = " + fmt(sf.last / 100, 2)],
        [["Sykefravær prosent", "sykefrav-r-prosent"], ["siste_dato_sf", "siste-dato-sf"], ["sykefravær_MV_siste_maaned", "sykefrav-r-mv-siste-maaned"]], "fact-frav-r"),
      "kpi-card--wide",
      withMekko ? '<div class="viz-slot" data-bi-mekko>' + mekkoHtml(r, mekkoW) + "</div>" : "");
    const points = (v) => fmt(v / 10, 1);
    const drgCard = card("DRG", drg.diff === null ? blank : fill(("{v} points"), { v: signed(drg.diff / 10, 1) }), "DRG avvik OUS (FIGUR)",
      [drg.diff === null ? fill(("fact_drg res NY has no results for {m}. The budget is {b} points, but the variance is blank, not 0."), { m: monthName(r.i), b: points(drg.bud) }) : fill(("Result {r} against a budget of {b} DRG points, that is {p} (DRG avvik prosent). Positive means more activity than budgeted."), { r: points(drg.res), b: points(drg.bud), p: pct(drg.diff / drg.bud) })],
      trace("fact_drg res NY", [rowLine("fact_drg res NY", drg.rows), rowLine("dim_DRG budsjett", drg.budRows)],
        drg.diff === null
          ? ["DRG avvik OUS (FIGUR) = BLANK", "DRG avvik prosent = BLANK"]
          : ["DRG avvik OUS (FIGUR) = " + points(drg.res) + " \u2212 " + points(drg.bud) + " = " + signed(drg.diff / 10, 1),
            "DRG avvik prosent = DIVIDE(" + signed(drg.diff / 10, 1) + ", " + points(drg.bud) + ") = " + pct(drg.diff / drg.bud)],
        [["DRG avvik OUS (FIGUR)", "drg-avvik-ous-figur"], ["DRG avvik prosent", "drg-avvik-prosent"]], "fact-drg-res-ny"));
    return { status, out: '<div class="kpi-grid">' + absence + finance + staff + drgCard + "</div>" + calendar };
  }

  // Controller: local state; ?vis=stopp or ?vis=klinikk-a is read once at load (fmt.js arrive).
  function mount(section) {
    const panel = section.querySelector("[data-report-panel]");
    const out = section.querySelector("[data-report-out]");
    const status = section.querySelector("[data-report-status]");
    let st = { ...DEFAULTS };
    // ?vis=stopp: the front-page check's fault. ?vis=klinikk-a: the opener's worked example, arriving at the sentence
    // that compares the mean with the pooled rate, with the top of the cards under the header when both fit.
    if (root.R8Arrive(() => section.querySelector(".demo-error"), panel.querySelector('[data-report-toggle="dobbel"]'))) st.dobbel = "1";
    else if (root.R8Arrive(() => out.querySelector(".mekko-gap"), out, "klinikk-a")) st = { ...PRESETS.clinicA };
    const press = (selector, on) => {
      for (const b of panel.querySelectorAll(selector)) b.setAttribute("aria-pressed", String(on(b)));
    };
    // The Mekko and the bridge take their slots' widths, known only after layout: the first run draws them twice.
    let mekkoW = 640;
    let finW = 222;
    const run = () => {
      // Re-rendering keeps each card's calculation open or closed as the reader left it.
      const open = [...out.querySelectorAll("details")].map((d) => d.open);
      const r = report(st);
      const m = reportMarkup(r, true, mekkoW, finW);
      out.innerHTML = m.out;
      out.querySelectorAll("details").forEach((d, j) => { d.open = Boolean(open[j]); });
      const slot = out.querySelector("[data-bi-mekko]");
      if (slot && Math.floor(slot.clientWidth) !== mekkoW) {
        mekkoW = Math.floor(slot.clientWidth);
        slot.innerHTML = mekkoHtml(r, mekkoW);
      }
      const fin = out.querySelector("[data-bi-fin]");
      if (fin && Math.floor(fin.clientWidth) !== finW) {
        finW = Math.floor(fin.clientWidth);
        fin.innerHTML = finHtml(r, finW);
      }
      const frame = out.querySelector("[data-tip-frame]");
      if (frame && root.R8Tip) root.R8Tip.attach(frame);
      // The calendar fits its box on a phone; it scrolls only with enlarged text, and then the chosen month comes into view.
      const month = out.querySelector("th.is-selected"), box = month?.closest(".table-scroll");
      if (box) box.scrollLeft = Math.max(0, month.offsetLeft + month.offsetWidth - box.clientWidth);
      status.textContent = m.status;
      press("[data-org]", (b) => b.dataset.org === st.org);
      press("[data-mnd]", (b) => b.dataset.mnd === st.mnd);
      press("[data-report-toggle]", (b) => st[b.dataset.reportToggle] === "1");
    };
    section.addEventListener("click", (event) => {
      const b = event.target.closest("button");
      if (!b || !section.contains(b)) return;
      if (b.dataset.org) st.org = b.dataset.org;
      else if (b.dataset.mnd) st.mnd = b.dataset.mnd;
      else if (b.dataset.reportToggle) st[b.dataset.reportToggle] = st[b.dataset.reportToggle] ? "" : "1";
      else if (b.dataset.reportPreset) st = { ...PRESETS[b.dataset.reportPreset] };
      else if (b.hasAttribute("data-report-reset")) st = { ...DEFAULTS };
      else return;
      run();
    });
    panel.hidden = false;
    run();
    root.R8Fit(out, () => run());
  }

  return { DEFAULTS, PRESETS, MONTHS, NODES, report, mekkoData, reportMarkup, orgName, mount };
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = create(require("../runtime-copy.cjs").nb.report, require("./fmt.js").fmt);
  module.exports.create = create;
} else {
  root.R8Report = create({}, root.R8Fmt);
  const section = document.querySelector("[data-report]");
  if (section) root.R8Report.mount(section);
}
})(typeof window !== "undefined" ? window : globalThis);
