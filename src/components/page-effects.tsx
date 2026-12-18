"use client";

import { useEffect } from "react";

export function PageEffects() {
  useEffect(() => {
    // O HTML pré-renderizado pode permanecer em cache na virada do ano.
    const year = document.querySelector("[data-current-year]");
    if (year) year.textContent = String(new Date().getFullYear());

    if (!("IntersectionObserver" in window)) return;

    const revealTargets = document.querySelectorAll(".reveal");
    const revealObserver = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("reveal-pending");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.15, rootMargin: "0px 0px -10% 0px" });

    // Mantém visível o conteúdo que já está na tela quando a página hidrata.
    for (const target of revealTargets) {
      if (target.getBoundingClientRect().top < window.innerHeight) continue;
      target.classList.add("reveal-pending");
      revealObserver.observe(target);
    }

    const bar = document.querySelector<HTMLElement>(".mobile-cta-bar");
    const contact = document.getElementById("contato");
    const contactObserver = new IntersectionObserver(([entry]) => {
      if (!bar || !entry) return;
      bar.dataset.hidden = String(entry.isIntersecting);
      bar.inert = entry.isIntersecting;
      document.body.classList.toggle("mobile-cta-hidden", entry.isIntersecting);
    }, { rootMargin: "0px 0px -40% 0px" });

    if (contact && bar) contactObserver.observe(contact);

    return () => {
      revealObserver.disconnect();
      contactObserver.disconnect();
      revealTargets.forEach((target) => target.classList.remove("reveal-pending"));
      if (bar) {
        bar.dataset.hidden = "false";
        bar.inert = false;
      }
      document.body.classList.remove("mobile-cta-hidden");
    };
  }, []);

  return null;
}
