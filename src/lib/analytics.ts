export const analyticsConsentKey = "mcostatech-analytics-consent";

export const analyticsEvents = [
  "click_whatsapp",
  "click_email",
  "click_instagram",
  "click_google_reviews",
  "service_interest",
  "click_tracking",
] as const;

type AnalyticsEvent = (typeof analyticsEvents)[number];

const sections = ["inicio", "servicos", "empresas", "avaliacoes", "contato", "rodape"];
const services = ["geral", "computador", "notebook", "formatacao", "limpeza", "backup", "instalacao", "empresa"];

export function conversion(event: string | undefined, section: string | undefined, service: string | undefined) {
  if (!analyticsEvents.includes(event as AnalyticsEvent)) return null;
  return {
    event: event as AnalyticsEvent,
    parameters: {
      ...(section && sections.includes(section) ? { section } : {}),
      ...(service && services.includes(service) ? { service } : {}),
    },
  };
}

export function analyticsEnabled(measurementId: string | undefined): measurementId is string {
  return /^G-[A-Z0-9]+$/.test(measurementId ?? "");
}
