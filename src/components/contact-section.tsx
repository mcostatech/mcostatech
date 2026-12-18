import { contact, contactLinks, whatsappAvailable } from "../lib/contact";

export function ContactSection() {
  return (
    <section id="contato" className="section">
      <div className="container">
        <div className="section-head">
          <h2>Contato</h2>
          <p>
            Conte o que está acontecendo com seu equipamento. Atendimento em {contact.region}.
          </p>
        </div>

          <div className="contact-channels">
            {whatsappAvailable && <a
              className="contact-channel"
              {...contactLinks.whatsapp}
            >
              <span className="contact-channel__icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.7-1.2A9 9 0 1 0 12 3Z"
                  />
                  <path
                    d="M8.5 8.8c.2-.6.9-.6 1.3-.2l.9 1c.3.3.3.8 0 1.1l-.5.6c.5 1 1.5 2 2.5 2.5l.6-.5c.3-.3.8-.3 1.1 0l1 .9c.4.4.4 1.1-.2 1.3-1.8.7-4.3.2-6.2-1.7-1.9-1.9-2.4-4.4-1.5-5Z"
                  />
                </svg>
              </span>
              <span>
                <strong>WhatsApp</strong>
                <span>Solicitar orçamento pelo WhatsApp</span>
              </span>
            </a>}

            <a
              className="contact-channel"
              {...contactLinks.instagram}
            >
              <span className="contact-channel__icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
                  <circle cx="12" cy="12" r="3.6" />
                  <circle
                    cx="16.6"
                    cy="7.4"
                    r="0.6"
                    fill="currentColor"
                    stroke="none"
                  />
                </svg>
              </span>
              <span>
                <strong>Instagram</strong>
                <span>Acompanhe novidades e bastidores</span>
              </span>
            </a>

            <a className="contact-channel" {...contactLinks.email}>
              <span className="contact-channel__icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2.5" />
                  <path d="M4 6.5l8 6 8-6" />
                </svg>
              </span>
              <span>
                <strong>E-mail</strong>
                <span>{contact.email}</span>
              </span>
            </a>

            <a
              className="contact-channel"
              {...contactLinks.googleBusiness}
            >
              <span className="contact-channel__icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21Z"
                  />
                  <circle cx="12" cy="9.5" r="2.4" />
                </svg>
              </span>
              <span>
                <strong>Ver perfil no Google</strong>
                <span>{contact.region}</span>
              </span>
            </a>
          </div>
      </div>
    </section>
  );
}
