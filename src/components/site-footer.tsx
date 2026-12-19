import { contact, contactLinks } from "../lib/contact";
import { navigationLinks } from "../lib/navigation";
import { SiteLogo } from "./site-logo";
import { LandingAnalytics } from "./landing-analytics";
import { analyticsEnabled } from "../lib/analytics";

export function SiteFooter({ trackingAvailable }: { trackingAvailable: boolean }) {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div>
          <SiteLogo />
          <p className="site-footer__slogan">Tecnologia que resolve.</p>
        </div>
        <nav className="footer-links" aria-label="Links do rodapé">
          {navigationLinks.slice(1).map(({ href, label }) => (
            <a key={href} href={href}>{label}</a>
          ))}
          <a {...contactLinks.instagram}>Instagram</a>
          <a {...contactLinks.email}>{contact.email}</a>
          {/* Links para fora da landing encerram o documento que carrega o GA4. */}
          {trackingAvailable && <a href="/rastreamento" data-event="click_tracking">Acompanhar serviço</a>}
          <a href="/privacidade">Privacidade</a>
        </nav>
      </div>
      <div className="container site-footer__credits">
        <p>
          © <span data-current-year>{new Date().getUTCFullYear()}</span> MCosta Tech. Todos os direitos reservados.
        </p>
        {analyticsEnabled(measurementId) && <LandingAnalytics measurementId={measurementId} />}
      </div>
    </footer>
  );
}
