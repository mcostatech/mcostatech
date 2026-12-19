"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { contactLinks } from "../lib/contact";
import { navigationLinks } from "../lib/navigation";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader({ logo }: { logo: ReactNode }) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (menuRef.current) menuRef.current.inert = !open;
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 960px)");

    function closeOnDesktop(event: MediaQueryListEvent) {
      if (event.matches) setOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    }

    desktop.addEventListener("change", closeOnDesktop);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener("change", closeOnDesktop);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <>
      <header className="site-header">
        <div className="container site-header__inner">
          {logo}
          <nav className="main-nav" aria-label="Navegação principal">
            {navigationLinks.map(({ href, label }) => (
              <a key={href} href={href}>{label}</a>
            ))}
          </nav>
          <div className="header-actions">
            <ThemeToggle />
            <a className="btn btn--primary btn--sm header-cta" {...contactLinks.whatsapp}>
              Solicitar atendimento
            </a>
            <button
              ref={toggleRef}
              className="nav-toggle"
              type="button"
              aria-label={open ? "Fechar menu" : "Abrir menu"}
              aria-expanded={open}
              aria-controls="menu-mobile"
              onClick={() => setOpen(!open)}
            >
              <span className="nav-toggle__bars" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <nav
        ref={menuRef}
        id="menu-mobile"
        className="mobile-nav"
        data-open={open}
        aria-label="Navegação mobile"
      >
        <ul>
          {navigationLinks.map(({ href, label }) => (
            <li key={href}>
              <a href={href} onClick={() => setOpen(false)}>{label}</a>
            </li>
          ))}
        </ul>
        <div className="mobile-nav__cta">
          <a
            className="btn btn--primary btn--block"
            {...contactLinks.whatsapp}
            onClick={() => setOpen(false)}
          >
            Solicitar atendimento
          </a>
        </div>
      </nav>
    </>
  );
}
