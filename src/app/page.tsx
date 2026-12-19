import type { Metadata } from "next";
import { ContactSection } from "../components/contact-section";
import { Faq } from "../components/faq";
import { PageEffects } from "../components/page-effects";
import { ServiceSections } from "../components/service-sections";
import { SiteFooter } from "../components/site-footer";
import { SiteHeader } from "../components/site-header";
import { SiteLogo } from "../components/site-logo";
import { contact, contactLinks, siteUrl, whatsappAvailable } from "../lib/contact";
import { Reviews } from "../components/reviews";
import { gatewaySecret, supabaseConfig } from "../lib/supabase/config";

const title = "Manutenção de Computadores em Sorocaba | MCosta Tech";
const description = "Manutenção de computadores e notebooks em Sorocaba. Formatação, diagnóstico, backup e suporte técnico. Solicite seu orçamento.";
const socialImage = new URL("/assets/social-preview.png", siteUrl).href;

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: siteUrl },
  openGraph: {
    type: "website",
    siteName: "MCosta Tech",
    title,
    description,
    url: siteUrl,
    locale: "pt_BR",
    images: [{ url: socialImage, width: 1200, height: 630, alt: "MCosta Tech, manutenção e suporte em Sorocaba" }],
  },
  twitter: { card: "summary_large_image", title, description, images: [socialImage] },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "MCosta Tech",
  description: "Manutenção de computadores e notebooks em Sorocaba para pessoas e pequenos negócios.",
  url: siteUrl,
  email: contact.email,
  areaServed: contact.region,
  logo: new URL("/assets/logo.svg", siteUrl).href,
  ...(whatsappAvailable ? { telephone: `+${contact.whatsapp}` } : {}),
  sameAs: [contactLinks.instagram.href, contactLinks.googleBusiness.href],
  knowsAbout: ["Manutenção de computadores e notebooks", "Formatação", "Backup", "Suporte técnico"],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <SiteHeader logo={<SiteLogo />} />
      <main id="conteudo" tabIndex={-1}>
        <section id="inicio" className="hero">
          <div className="container hero__inner">
            <div>
              <span className="hero__eyebrow">Tecnologia que resolve.</span>
              <h1>Manutenção de computadores e notebooks em Sorocaba</h1>
              <p className="hero__subheadline">
                Diagnóstico, manutenção, formatação e suporte técnico para pessoas e pequenos negócios.
              </p>
              <p className="hero__lede">
                Conte o que está acontecendo com seu equipamento. Explicamos o
                diagnóstico e só iniciamos o serviço depois que você aprovar o orçamento.
              </p>

              <div className="hero__actions">
                <a className="btn btn--primary" {...contactLinks.whatsapp}>
                  {whatsappAvailable ? "Solicitar orçamento pelo WhatsApp" : "Ver canais de atendimento"}
                </a>
                <a className="btn btn--secondary" href="#servicos">Conhecer serviços</a>
              </div>

              <p className="hero__note">
                Sem compromisso: o orçamento é feito depois da análise do seu
                caso.
              </p>
            </div>

            <div className="hero__visual" aria-hidden="true">
              <svg
                viewBox="0 0 220 190"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect
                  x="18"
                  y="18"
                  width="184"
                  height="118"
                  rx="10"
                  stroke="var(--color-text-muted)"
                  strokeWidth="2"
                  opacity="0.5"
                />
                <path
                  d="M40 60h70M40 78h100M40 96h60"
                  stroke="var(--brand-blue)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <circle
                  cx="168"
                  cy="96"
                  r="16"
                  stroke="var(--brand-cyan)"
                  strokeWidth="3"
                />
                <path
                  d="M162 96l4 5 9-11"
                  stroke="var(--brand-cyan)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M70 150v14M150 150v14M55 164h110"
                  stroke="var(--color-text-muted)"
                  strokeWidth="2"
                  opacity="0.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        </section>

        <ServiceSections />

        <section id="empresas" className="section section--alt">
          <div className="container">
            <div className="business-panel reveal">
              <div>
                <h2>Tecnologia para o dia a dia do seu negócio</h2>
                <p>
                  Ajudamos pequenos negócios em Sorocaba a manter computadores,
                  impressoras e recursos de trabalho funcionando. Conte o que
                  está afetando sua rotina para avaliarmos como ajudar.
                </p>
                <div className="tag-list">
                  <span className="tag">Computadores</span>
                  <span className="tag">Notebooks</span>
                  <span className="tag">Impressoras</span>
                  <span className="tag">Periféricos</span>
                  <span className="tag">Suporte técnico</span>
                </div>
                <div className="business-panel__actions">
                  <a className="btn btn--primary" {...contactLinks.whatsappBusiness}>
                    Falar sobre minha necessidade
                  </a>
                </div>
              </div>

              <svg
                viewBox="0 0 220 170"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <rect
                  x="20"
                  y="20"
                  width="130"
                  height="88"
                  rx="8"
                  stroke="var(--color-text-muted)"
                  strokeWidth="2"
                  opacity="0.5"
                />
                <path
                  d="M40 50h70M40 66h90M40 82h50"
                  stroke="var(--brand-blue)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <rect
                  x="150"
                  y="70"
                  width="50"
                  height="60"
                  rx="6"
                  stroke="var(--brand-cyan)"
                  strokeWidth="2.5"
                />
                <path
                  d="M160 86h30M160 98h30M160 110h18"
                  stroke="var(--brand-cyan)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        </section>

        <section id="sobre" className="section">
          <div className="container about__inner">
            <div>
              <h2>
                A MCosta Tech nasceu para tornar a tecnologia mais simples e
                confiável.
              </h2>
              <p>
                Oferecemos atendimento técnico para pessoas e pequenos negócios,
                combinando conhecimento técnico, clareza no processo e um
                atendimento próximo — do primeiro contato até a conclusão do
                serviço.
              </p>
              <p>
                A empresa está começando agora, com foco em suporte e manutenção,
                e com espaço para crescer conforme a necessidade dos clientes.
              </p>

              <div className="about__founder">
                <span className="about__founder-mark" aria-hidden="true">M</span>
                <span><strong>Fundador:</strong> Matheus Costa</span>
              </div>
            </div>

            <div className="about__logo">
              {/* O SVG local mantém as dimensões definidas no site original. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/logo.svg"
                alt="Logotipo da MCosta Tech"
                width="200"
                height="200"
              />
            </div>
          </div>
        </section>

        <Reviews />

        <Faq />

        <ContactSection />

        <section className="section section--tight">
          <div className="container">
            <div className="cta-final reveal">
              <h2>Precisa resolver um problema com tecnologia?</h2>
              <p>
                Conte o que está acontecendo e descubra como a MCosta Tech pode
                ajudar.
              </p>
              <div className="hero__actions">
                <a className="btn btn--primary" {...contactLinks.whatsapp}>
                  Solicitar atendimento
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter trackingAvailable={Boolean(supabaseConfig() && gatewaySecret())} />
      <div className="mobile-cta-bar" data-hidden="false">
        <a className="btn btn--primary btn--block" {...contactLinks.whatsapp}>
          {whatsappAvailable ? "Solicitar orçamento pelo WhatsApp" : "Ver canais de atendimento"}
        </a>
      </div>
      <PageEffects />
    </>
  );
}
