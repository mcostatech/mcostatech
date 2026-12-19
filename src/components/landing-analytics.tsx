"use client";

import { useEffect, useRef, useState } from "react";
import { analyticsConsentKey, conversion } from "../lib/analytics";
import { siteUrl } from "../lib/contact";

type Preference = "granted" | "denied";
const viewedStreams = new Set<string>();
const landingPage = { page_location: siteUrl, page_referrer: "" };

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
  const banner = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const preferencesButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const showBanner = ready && (preference === null || editing);

  useEffect(() => {
    const box = banner.current;
    if (!showBanner || !box) {
      if (restoreFocus.current) preferencesButton.current?.focus();
      restoreFocus.current = false;
      return;
    }
    if (editing) heading.current?.focus({ preventScroll: true });
    const reserveSpace = () => box.parentElement?.style.setProperty("--privacy-banner-height", `${box.offsetHeight}px`);
    reserveSpace();
    const observer = new ResizeObserver(reserveSpace);
    observer.observe(box);
    const container = box.parentElement;
    return () => {
      observer.disconnect();
      container?.style.removeProperty("--privacy-banner-height");
    };
  }, [editing, showBanner]);

  useEffect(() => {
    // Lê a preferência depois da hidratação, desde que o navegador permita armazenamento.
    const syncPreference = (event?: StorageEvent) => {
      if (event?.key && event.key !== analyticsConsentKey) return;
      const saved = readConsent();
      if (saved !== "granted") window[`ga-disable-${measurementId}`] = true;
      setPreference(saved);
      setReady(true);
    };
    const timer = window.setTimeout(syncPreference, 0);
    window.addEventListener("storage", syncPreference);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", syncPreference);
    };
  }, [measurementId]);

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
        ...landingPage,
      });
      const tag = document.createElement("script");
      tag.async = true;
      tag.referrerPolicy = "no-referrer";
      tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.append(tag);
    }

    const pageParameters = { ...landingPage, send_to: measurementId };
    // Um novo aceite após a revogação não reinicia a visualização deste documento.
    if (!viewedStreams.has(measurementId)) {
      viewedStreams.add(measurementId);
      browser.gtag("event", "page_view", pageParameters);
    }

    function recordClick(event: MouseEvent) {
      if (browser.location.pathname !== "/" || !(event.target instanceof Element) || browser[`ga-disable-${measurementId}`]) return;
      const link = event.target.closest<HTMLAnchorElement>("a[data-event]");
      if (!link || !link.getAttribute("href") || link.getAttribute("href")?.startsWith("#")) return;
      const section = link.closest("section")?.id ?? (link.closest("footer") ? "rodape" : undefined);
      const hit = conversion(link.dataset.event, section, link.dataset.service);
      if (hit) browser.gtag?.("event", hit.event, { ...pageParameters, ...hit.parameters });
    }
    document.addEventListener("click", recordClick);
    return () => {
      document.removeEventListener("click", recordClick);
      browser[`ga-disable-${measurementId}`] = true;
    };
  }, [measurementId, preference]);

  function choose(value: Preference) {
    restoreFocus.current = editing;
    if (value === "denied") {
      window[`ga-disable-${measurementId}`] = true;
      const domain = new URL(siteUrl).hostname;
      for (const entry of document.cookie.split(";")) {
        const name = entry.trim().split("=")[0];
        if (!/^_ga(?:_[A-Z0-9]+)?$/i.test(name)) continue;
        document.cookie = `${name}=; Max-Age=0; Path=/`;
        if (location.hostname === domain || location.hostname.endsWith(`.${domain}`)) {
          document.cookie = `${name}=; Max-Age=0; Path=/; Domain=${domain}`;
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
      {!showBanner ? (
        <button ref={preferencesButton} className="text-link" type="button" onClick={() => setEditing(true)}>Preferências de cookies</button>
      ) : (
        <section className="privacy-banner" ref={banner} aria-labelledby="privacy-banner-title"
          onKeyDown={(event) => {
            if (event.key === "Escape" && editing) {
              restoreFocus.current = true;
              setEditing(false);
            }
          }}>
          <div>
            <h2 id="privacy-banner-title" ref={heading} tabIndex={-1}>Sua privacidade</h2>
            <p>Com sua permissão, o Google Analytics mede visitas e interações na página inicial. Cookies necessários continuam funcionando conforme o uso do site.</p>
            <a className="text-link" href="/privacidade">Política de Privacidade</a>
          </div>
          <div className="privacy-control__actions">
            <button className="btn btn--secondary" type="button" onClick={() => choose("granted")}>Aceitar opcionais</button>
            <button className="btn btn--secondary" type="button" onClick={() => choose("denied")}>Recusar opcionais</button>
          </div>
        </section>
      )}
    </div>
  );
}
