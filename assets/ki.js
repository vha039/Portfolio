(function (root) {
"use strict";
function create(copy) {
  const AXES = ({"grad":{"label":"GRAD","tip":"Grad: språket gjør et bidrag, en rolle eller en usikkerhet sterkere enn kilden dekker."},"resultat":{"label":"RESULTAT","tip":"Resultat: utkastet legger til en effekt, besparelse eller ibruktaking som ikke er dokumentert."},"ansvar":{"label":"ANSVAR","tip":"Ansvar: utkastet flytter felles eller kollegers arbeid over til eneansvar, eller blander privat arbeid og jobb."}});
  const CASES = ([{"id":"gevinst","chip":"Gevinst · team og resultat","href":"gevinst.html#rolle","source":"Én av fire medutviklere, med bidrag til forskning, økonomi og metode. Kodet all VBA i gevinstdatabasen. Innført som sykehusstandard. Var fortsatt i bruk om lag 2,5 år senere. Metodikkens innføring sier ikke hvor store gevinster tiltakene har gitt.","draft":"Jeg ledet utviklingen av sykehusets gevinstmetodikk og sparte sykehuset for millioner gjennom gevinstdatabasen.","published":"Jeg var én av fire medutviklere. Metodikken ble innført som felles standard for hele sykehuset og var fortsatt i bruk om lag to og et halvt år senere.","tags":["ansvar","resultat"],"why":"Utkastet endrer «én av fire medutviklere» til «ledet utviklingen» (ansvar) og finner opp sparte millioner som kilden ikke bærer (resultat)."},{"id":"prognose","chip":"Prognose · «mye av» fjernet","href":"prognose.html#rolle","source":"I fase I hadde jeg ansvar for arkitektur, orkestrering og integrasjon. En kollega utviklet den opprinnelige XGBoost-modellen og gjorde mye av data- og variabelarbeidet.","draft":"Jeg bygget prognosemodellen i fase I, mens en kollega hjalp til med deler av dataarbeidet.","published":"I fase I hadde jeg ansvar for arkitektur, orkestrering og integrasjon. En kollega utviklet den opprinnelige XGBoost-modellen og gjorde mye av data- og variabelarbeidet.","tags":["grad","ansvar"],"why":"Et typisk modellutkast strammer inn teksten ved å nedtone «utviklet den opprinnelige XGBoost-modellen og gjorde mye av data- og variabelarbeidet» til «hjalp til med deler» (grad), og flytter eierskapet til modellen over på meg (ansvar)."},{"id":"ste","chip":"Steril logistikk · status","href":"utfyllende.html#ste","source":"Modellen ble ferdigstilt tidlig i 2026 og overlevert til controllere. Organisatorisk bruk og endelige vekter er ikke avklart.","draft":"Fordelingsmodellen ble tatt i bruk av controllerne for å fordele gevinstene av steril logistikk mellom klinikkene.","published":"Modellen ble ferdigstilt tidlig i 2026 og overlevert til controllere. Organisatorisk bruk og endelige vekter er ikke avklart.","tags":["resultat"],"why":"Overlevering er ikke det samme som tatt i bruk. Utkastet hopper over skillet mellom fullført leveranse og avklart organisatorisk bruk (resultat)."},{"id":"superbruker","chip":"KI-superbruker · rolle","href":"#superbruker","source":"Jeg har i om lag tre år vært registrert som KI-superbruker ved Oslo universitetssykehus. I rollen svarer jeg på tekniske spørsmål om KI i en Teams-kanal. Strict LLM Composer er et personlig prosjekt, ikke en leveranse til sykehuset.","draft":"Som KI-ansvarlig ved Oslo universitetssykehus leder jeg KI-opplæringen og har bygget sykehusets egen plattform for faktabundet KI-tekst.","published":"Jeg har i om lag tre år vært registrert som KI-superbruker ved Oslo universitetssykehus. I rollen svarer jeg på tekniske spørsmål om KI i en Teams-kanal. Strict LLM Composer er et personlig prosjekt, ikke en leveranse til sykehuset.","tags":["grad","ansvar"],"why":"Utkastet løfter en registrert superbrukerrolle i en Teams-kanal til «KI-ansvarlig» (grad), og blander et personlig prosjekt sammen med en sykehusleveranse (ansvar)."}]);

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
        '<div><p class="eyebrow">' + esc(("Kildetaket · Strict LLM Composer")) + '</p><h3 id="kildetak-title">' + esc(("Hva modellen ikke får lov til å finne på")) + "</h3></div>" +
        '<button type="button" class="kildetak-close" data-kildetak-close>' + esc(("Lukk")) + "</button>" +
      "</div>" +
      '<p class="synthetic">' + esc(("Syntetisk illustrasjon. Kjører ikke originalsystemet.")) + "</p>" +
      '<p class="source-note">' + esc(("Utkastene er laget for siden. Kilden og den publiserte teksten bygger på setninger fra nettstedet. Personlig prosjekt, ikke en leveranse til sykehuset.")) + "</p>" +
      '<div class="chips kildetak-controls" role="group" aria-label="' + esc(("Velg eksempel")) + '">' + chips + "</div>" +
      '<div class="chart-frame kildetak-frame" data-kildetak-frame>' +
        '<div class="kildetak-grid">' +
          '<article class="kildetak-col is-source">' +
            '<p class="kildetak-col-head">' + esc(("1. Kilden (publisert grunnlag)")) + "</p>" +
            '<p class="kildetak-quote">' + esc(current.source) + "</p>" +
            '<p class="kildetak-meta"><a class="kildetak-link" href="' + esc(current.href) + '">' + esc(("Åpne stedet på siden")) + "</a></p>" +
          "</article>" +
          '<article class="kildetak-col is-rejected">' +
            '<div class="kildetak-col-bar"><p class="kildetak-col-head">' + esc(("2. Utkast")) + '</p><span class="kildetak-badge">' + esc(("Avvist: over kildetaket")) + "</span></div>" +
            '<p class="kildetak-quote"><del class="kildetak-del">' + esc(current.draft) + "</del></p>" +
            '<div class="kildetak-tags">' + tags + "</div>" +
          "</article>" +
          '<article class="kildetak-col is-published">' +
            '<div class="kildetak-col-bar"><p class="kildetak-col-head">' + esc(("3. Publisert")) + '</p><span class="kildetak-ok">' + esc(("Innenfor kildetaket")) + "</span></div>" +
            '<p class="kildetak-quote">' + esc(current.published) + "</p>" +
          "</article>" +
        "</div>" +
        '<p class="kildetak-why" aria-live="polite"><strong>' + esc(("Hvorfor utkastet ble avvist:")) + "</strong> " + esc(current.why) + "</p>" +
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
