"use client";

import { useEffect, useState } from "react";
import { analyticsConsentKey, conversion } from "../lib/analytics";
import { siteUrl } from "../lib/contact";

type Preference = "granted" | "denied";
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

function readConsent(): Preference | null {
  try {
    const value = localStorage.getItem(analyticsConsentKey);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

export function LandingAnalytics({ measurementId }: { measurementId: string }) {
  const [preference, setPreference] = useState<Preference | null>(null);
  const [editing, setEditing] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Lê a preferência depois da hidratação, desde que o navegador permita armazenamento.
    const syncPreference = () => {
      setPreference(readConsent());
      setReady(true);
    };
    const timer = window.setTimeout(syncPreference, 0);
    window.addEventListener("storage", syncPreference);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", syncPreference);
    };
  }, []);

  useEffect(() => {
    if (preference !== "granted" || location.pathname !== "/") return;
    const browser = window;
    browser[`ga-disable-${measurementId}`] = false;

    if (!browser.gtag) {
      browser.dataLayer = browser.dataLayer ?? [];
      browser.gtag = function () {
        // A fila do Google espera receber um objeto arguments.
        // eslint-disable-next-line prefer-rest-params
        browser.dataLayer?.push(arguments);
      };
      browser.gtag("js", new Date());
      browser.gtag("config", measurementId, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: siteUrl,
        page_referrer: "",
      });
      const tag = document.createElement("script");
      tag.async = true;
      tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.append(tag);
    }

    function recordClick(event: MouseEvent) {
      if (browser.location.pathname !== "/" || !(event.target instanceof Element) || browser[`ga-disable-${measurementId}`]) return;
      const link = event.target.closest<HTMLAnchorElement>("a[data-event]");
      if (!link || !link.getAttribute("href") || link.getAttribute("href")?.startsWith("#")) return;
      const section = link.closest("section")?.id ?? (link.closest("footer") ? "rodape" : undefined);
      const hit = conversion(link.dataset.event, section, link.dataset.service);
      if (hit) browser.gtag?.("event", hit.event, { ...hit.parameters, send_to: measurementId });
    }
    document.addEventListener("click", recordClick);
    return () => {
      document.removeEventListener("click", recordClick);
      browser[`ga-disable-${measurementId}`] = true;
    };
  }, [measurementId, preference]);

  function choose(value: Preference) {
    if (value === "denied") {
      window[`ga-disable-${measurementId}`] = true;
      for (const entry of document.cookie.split(";")) {
        const name = entry.trim().split("=")[0];
        if (!/^_ga(?:_[A-Z0-9]+)?$/i.test(name)) continue;
        document.cookie = `${name}=; Max-Age=0; Path=/`;
        if (location.hostname.endsWith("mcostatech.com.br")) {
          document.cookie = `${name}=; Max-Age=0; Path=/; Domain=mcostatech.com.br`;
        }
      }
    }
    try {
      localStorage.setItem(analyticsConsentKey, value);
    } catch {
      // A escolha continua válida nesta página sem armazenamento persistente.
    }
    setPreference(value);
    setEditing(false);
  }

  if (!ready) return null;
  return (
    <div className="privacy-control">
      {preference !== null && !editing ? (
        <button className="text-link" type="button" onClick={() => setEditing(true)}>Preferências de medição</button>
      ) : (
        <section aria-label="Preferências de medição">
          <p>Com sua autorização, usamos o Google Analytics para contar interações com os canais de atendimento.</p>
          <p><a className="text-link" href="/privacidade">Como tratamos os dados</a></p>
          <div className="privacy-control__actions">
            <button className="btn btn--secondary btn--sm" type="button" onClick={() => choose("granted")}>Aceitar medição</button>
            <button className="btn btn--secondary btn--sm" type="button" onClick={() => choose("denied")}>Recusar medição</button>
          </div>
        </section>
      )}
    </div>
  );
}
