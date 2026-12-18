"use client";

import { useEffect, useRef } from "react";
import { darkThemeQuery, themeStorageKey } from "../lib/theme";

function isDarkTheme() {
  const theme = document.documentElement.dataset.theme;
  return theme ? theme === "dark" : window.matchMedia(darkThemeQuery).matches;
}

export function ThemeToggle() {
  const toggleRef = useRef<HTMLButtonElement>(null);

  function updateLabel() {
    toggleRef.current?.setAttribute(
      "aria-label",
      isDarkTheme() ? "Ativar tema claro" : "Ativar tema escuro",
    );
  }

  useEffect(() => {
    const systemTheme = window.matchMedia(darkThemeQuery);
    const themeObserver = new MutationObserver(updateLabel);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    updateLabel();
    systemTheme.addEventListener("change", updateLabel);
    return () => {
      themeObserver.disconnect();
      systemTheme.removeEventListener("change", updateLabel);
    };
  }, []);

  function toggleTheme() {
    const theme = isDarkTheme() ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(themeStorageKey, theme);
    } catch {
      // A troca ainda funciona nesta página se o navegador bloquear o armazenamento.
    }
    updateLabel();
  }

  return (
    <button
      ref={toggleRef}
      className="theme-toggle"
      type="button"
      aria-label="Alternar entre tema claro e escuro"
      onClick={toggleTheme}
    >
      <svg
        className="show-on-light"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2.5v2.6M12 18.9v2.6M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12h2.6M18.9 12h2.6M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" />
      </svg>
      <svg
        className="show-on-dark"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
      </svg>
    </button>
  );
}
