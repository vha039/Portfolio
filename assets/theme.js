"use strict";
(() => {
  const root = document.documentElement;
  const key = "portfolio.theme";
  const choices = ["system", "lys", "mork"];
  let theme = "system";
  try {
    const saved = localStorage.getItem(key) || JSON.parse(localStorage.getItem("r8.preferences") || "{}").theme;
    if (choices.includes(saved)) theme = saved;
  } catch {}
  root.classList.add("js");
  const apply = () => {
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
    document.querySelectorAll("[data-theme-choice]").forEach((item) =>
      item.setAttribute("aria-pressed", String(item.dataset.themeChoice === theme)));
  };
  apply();
  document.addEventListener("DOMContentLoaded", () => {
    apply();
    const menu = document.querySelector(".theme");
    if (!menu) return;
    // A click or tap elsewhere closes the menu, and so does Tab moving focus out of it.
    document.addEventListener("pointerdown", (event) => {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
    menu.addEventListener("focusout", (event) => {
      if (menu.open && event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
    });
    menu.addEventListener("click", (event) => {
      const selected = event.target.closest("button[data-theme-choice]");
      if (!selected || !choices.includes(selected.dataset.themeChoice)) return;
      theme = selected.dataset.themeChoice;
      try { localStorage.setItem(key, theme); } catch {}
      apply();
      menu.open = false;
      menu.querySelector("summary").focus();
    });
    menu.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !menu.open) return;
      menu.open = false;
      menu.querySelector("summary").focus();
    });
  });
})();
