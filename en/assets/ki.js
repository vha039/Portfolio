(function (root) {
"use strict";
function create(copy) {
  const AXES = ({"grad":{"label":"DEGREE","tip":"Degree: the wording makes a contribution, role or certainty stronger than the source covers."},"resultat":{"label":"RESULT","tip":"Result: the draft adds an effect, saving or adoption that is not documented."},"ansvar":{"label":"RESPONSIBILITY","tip":"Responsibility: the draft shifts shared or colleagues' work to sole ownership, or mixes personal and hospital work."}});
  const CASES = ([{"id":"gevinst","chip":"Benefits · team and result","href":"gevinst.html#rolle","source":"One of four co-developers, contributing to research, economics and method. Wrote all the VBA in the benefits database. Adopted as the hospital standard. Was still in use about 2.5 years later. The adoption of the methodology does not say how large the benefits from the measures have been.","draft":"I led the development of the hospital's benefits methodology and saved the hospital millions through the benefits database.","published":"I was one of four co-developers. The methodology became the hospital-wide standard and was still in use about two and a half years later.","tags":["ansvar","resultat"],"why":"The draft changes 'one of four co-developers' into 'led the development' (responsibility) and invents millions saved that the source does not support (result)."},{"id":"prognose","chip":"Forecasting · 'much of' removed","href":"prognose.html#rolle","source":"My phase I work covered architecture, orchestration and integration. A colleague built the original XGBoost model and did much of the data and feature work.","draft":"I built the forecasting model in phase I, while a colleague helped with parts of the data work.","published":"My phase I work covered architecture, orchestration and integration. A colleague built the original XGBoost model and did much of the data and feature work.","tags":["grad","ansvar"],"why":"A typical model draft tightens the prose by downgrading 'built the original XGBoost model and did much of the data and feature work' to 'helped with parts' (degree), and shifts ownership of the model onto me (responsibility)."},{"id":"ste","chip":"Sterile logistics · status","href":"utfyllende.html#ste","source":"The model was completed in early 2026 and handed over to controllers. Organisational use and the final weights have not been settled.","draft":"The allocation model was adopted by the controllers to distribute the benefits of sterile logistics across the divisions.","published":"The model was completed in early 2026 and handed over to controllers. Organisational use and the final weights have not been settled.","tags":["resultat"],"why":"Handover is not the same as adoption. The draft skips the distinction between a completed delivery and settled organisational use (result)."},{"id":"superbruker","chip":"AI super user · role","href":"#superbruker","source":"For about three years I have been a registered AI super user at Oslo University Hospital. In the role I answer technical questions about AI in a Teams channel. Strict LLM Composer is a personal project, not a deliverable to the hospital.","draft":"As AI lead at Oslo University Hospital I direct AI training and built the hospital's own platform for fact-grounded AI text.","published":"For about three years I have been a registered AI super user at Oslo University Hospital. In the role I answer technical questions about AI in a Teams channel. Strict LLM Composer is a personal project, not a deliverable to the hospital.","tags":["grad","ansvar"],"why":"The draft inflates a registered super user role in a Teams channel into 'AI lead' (degree), and merges a personal project into a hospital deliverable (responsibility)."}]);

  function isUnlocked(search) {
    return new URLSearchParams(search || "").get("vis") === "kildetak";
  }

  function getCase(id) {
    return CASES.find((item) => item.id === id) || CASES[0];
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderPanel(activeId) {
    const current = getCase(activeId);
    const chips = CASES.map((item) =>
      '<button type="button" data-kildetak-case="' + esc(item.id) + '" aria-pressed="' + (item.id === current.id) + '">' + esc(item.chip) + "</button>"
    ).join("");
    const tags = current.tags.map((key) => {
      const axis = AXES[key];
      return '<button type="button" class="kildetak-tag" data-tip="' + esc(axis.tip) + '" aria-label="' + esc(axis.label + ": " + axis.tip) + '">' + esc(axis.label) + "</button>";
    }).join("");
    return '<div class="kildetak-head">' +
        '<div><p class="eyebrow">' + esc(("The source ceiling · Strict LLM Composer")) + '</p><h3 id="kildetak-title">' + esc(("What the model is not allowed to invent")) + "</h3></div>" +
        '<button type="button" class="kildetak-close" data-kildetak-close>' + esc(("Close")) + "</button>" +
      "</div>" +
      '<p class="synthetic">' + esc(("Synthetic illustration. Does not run the original system.")) + "</p>" +
      '<p class="source-note">' + esc(("The drafts were written for this page. The source and the published text are based on sentences from the site. Personal project, not a deliverable to the hospital.")) + "</p>" +
      '<div class="chips kildetak-controls" role="group" aria-label="' + esc(("Choose example")) + '">' + chips + "</div>" +
      '<div class="chart-frame kildetak-frame" data-kildetak-frame>' +
        '<div class="kildetak-grid">' +
          '<article class="kildetak-col is-source">' +
            '<p class="kildetak-col-head">' + esc(("1. The source (published basis)")) + "</p>" +
            '<p class="kildetak-quote">' + esc(current.source) + "</p>" +
            '<p class="kildetak-meta"><a class="kildetak-link" href="' + esc(current.href) + '">' + esc(("Open on the site")) + "</a></p>" +
          "</article>" +
          '<article class="kildetak-col is-rejected">' +
            '<div class="kildetak-col-bar"><p class="kildetak-col-head">' + esc(("2. Draft")) + '</p><span class="kildetak-badge">' + esc(("Rejected: above the source ceiling")) + "</span></div>" +
            '<p class="kildetak-quote"><del class="kildetak-del">' + esc(current.draft) + "</del></p>" +
            '<div class="kildetak-tags">' + tags + "</div>" +
          "</article>" +
          '<article class="kildetak-col is-published">' +
            '<div class="kildetak-col-bar"><p class="kildetak-col-head">' + esc(("3. Published")) + '</p><span class="kildetak-ok">' + esc(("Within the source ceiling")) + "</span></div>" +
            '<p class="kildetak-quote">' + esc(current.published) + "</p>" +
          "</article>" +
        "</div>" +
        '<p class="kildetak-why" aria-live="polite"><strong>' + esc(("Why the draft was rejected:")) + "</strong> " + esc(current.why) + "</p>" +
        '<div class="chart-tooltip" data-tip-box hidden role="tooltip"></div>' +
      "</div>";
  }

  function mount(doc) {
    const host = doc.querySelector("[data-kildetak]");
    if (!host || !isUnlocked(window.location.search)) return false;
    let activeId = CASES[0].id;
    host.hidden = false;
    host.setAttribute("aria-labelledby", "kildetak-title");

    function paint(focusCaseId) {
      host.innerHTML = renderPanel(activeId);
      const frame = host.querySelector("[data-kildetak-frame]");
      if (frame && root.R8Tip) root.R8Tip.attach(frame);
      if (focusCaseId) {
        const btn = host.querySelector('[data-kildetak-case="' + focusCaseId + '"]');
        if (btn) btn.focus();
      }
    }

    function onKey(event) {
      if (event.key !== "Escape") return;
      const tema = doc.getElementById("tema");
      if (tema && tema.open) return;
      const box = host.querySelector("[data-tip-box]");
      if (box && !box.hidden) {
        if (root.R8Tip) root.R8Tip.hide();
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      event.preventDefault();
      close();
    }

    function onClick(event) {
      const closeBtn = event.target.closest("[data-kildetak-close]");
      if (closeBtn) {
        close();
        return;
      }
      // A tap does not focus a button on every touch browser; focus is what opens the tag's definition.
      const tag = event.target.closest(".kildetak-tag");
      if (tag) {
        tag.focus();
        return;
      }
      const chip = event.target.closest("[data-kildetak-case]");
      if (chip) {
        activeId = chip.dataset.kildetakCase;
        paint(activeId);
      }
    }

    function close() {
      if (root.R8Tip) root.R8Tip.hide();
      doc.removeEventListener("keydown", onKey, true);
      host.removeEventListener("click", onClick);
      const url = new URL(window.location.href);
      url.searchParams.delete("vis");
      const query = url.searchParams.toString();
      const next = url.pathname + (query ? "?" + query : "") + url.hash;
      window.history.replaceState(window.history.state, "", next);
      for (const link of doc.querySelectorAll("#language-switch a[hreflang]")) {
        link.href = link.getAttribute("href").replace(/[?#].*$/, "") + window.location.search + window.location.hash;
      }
      host.innerHTML = "";
      host.hidden = true;
      host.removeAttribute("aria-labelledby");
      const target = doc.getElementById("x3");
      if (target) {
        if (!target.hasAttribute("tabindex") && target.tabIndex < 0) target.tabIndex = -1;
        target.focus();
      }
    }

    host.addEventListener("click", onClick);
    doc.addEventListener("keydown", onKey, true);
    paint();
    if (!window.location.hash) host.scrollIntoView({ block: "start" });
    return true;
  }

  return { isUnlocked, getCase, renderPanel, mount, CASES, AXES };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = create(require("../runtime-copy.cjs").nb.ki);
  module.exports.create = create;
} else {
  const api = create({});
  root.R8Ki = api;
  api.mount(document);
}
})(typeof window !== "undefined" ? window : globalThis);
