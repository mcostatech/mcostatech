import type { ReactNode } from "react";
import { whatsappAvailable, whatsappLink, type ContactTopic } from "../lib/contact";

const serviceTopics: Partial<Record<string, ContactTopic>> = {
  "Formatação e reinstalação do Windows": "formatacao",
  "Limpeza de computadores e notebooks": "limpeza",
  "Manutenção de desktops e notebooks": "notebook",
  "Diagnóstico de problemas": "computador",
  "Instalação e configuração de programas": "instalacao",
  "Backup e transferência de dados": "backup",
};

function SectionIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const benefits = [
  {
    title: "Atendimento claro",
    description: "Explicamos o problema e o serviço necessário antes de qualquer execução.",
    icon: (
      <SectionIcon>
        <path
          d="M20 11.5a7.5 7.5 0 0 1-11.34 6.45L4 19l1.13-4.4A7.5 7.5 0 1 1 20 11.5Z"
        />
      </SectionIcon>
    ),
  },
  {
    title: "Soluções práticas",
    description: "O foco é resolver a necessidade real do seu equipamento ou negócio.",
    icon: (
      <SectionIcon>
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="3.2" />
      </SectionIcon>
    ),
  },
  {
    title: "Atendimento responsável",
    description: "Cuidado com o equipamento e com os dados e informações do cliente.",
    icon: (
      <SectionIcon>
        <path
          d="M12 3l7 3.2v5.3c0 4.6-3 8.3-7 9.5-4-1.2-7-4.9-7-9.5V6.2Z"
        />
        <path d="M9 12.2l2.1 2.1L15.5 10" />
      </SectionIcon>
    ),
  },
  {
    title: "Pessoas e pequenos negócios",
    description: "Atendimento adaptado para as necessidades de tecnologia do dia a dia.",
    icon: (
      <SectionIcon>
        <circle cx="8.5" cy="8.5" r="3" />
        <path d="M2.5 19.5c0-3.3 2.7-5.7 6-5.7s6 2.4 6 5.7" />
        <circle cx="17" cy="9.5" r="2.4" />
        <path d="M15.6 13.9c2.6.3 4.4 2.4 4.4 5.1" />
      </SectionIcon>
    ),
  },
];

const services = [
  {
    title: "Suporte e Manutenção",
    description: "Cuidado completo do dia a dia do seu computador ou notebook.",
    items: [
      "Formatação e reinstalação do Windows",
      "Diagnóstico de problemas",
      "Manutenção preventiva",
      "Limpeza de computadores e notebooks",
      "Manutenção de desktops e notebooks",
    ],
    icon: (
      <SectionIcon>
        <path
          d="M14.7 6.3a3.5 3.5 0 0 1-4.7 4.7L4 17l3 3 6-6a3.5 3.5 0 0 1 4.7-4.7L21 6l-3-3-3.3 3.3Z"
        />
      </SectionIcon>
    ),
  },
  {
    title: "Configuração e Instalação",
    description: "Tudo pronto para usar, do jeito certo desde o início.",
    items: [
      "Instalação e configuração de programas",
      "Instalação e configuração de drivers",
      "Configuração de impressoras e periféricos",
    ],
    icon: (
      <SectionIcon>
        <circle cx="12" cy="12" r="3" />
        <path
          d="M19.4 13.5a7.4 7.4 0 0 0 0-3l1.9-1.5-2-3.4-2.3.6a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.2a7.6 7.6 0 0 0-2.6 1.5l-2.3-.6-2 3.4L4.6 10.5a7.4 7.4 0 0 0 0 3l-1.9 1.5 2 3.4 2.3-.6c.75.66 1.63 1.17 2.6 1.5l.4 2.2h4l.4-2.2a7.6 7.6 0 0 0 2.6-1.5l2.3.6 2-3.4-1.9-1.5Z"
        />
      </SectionIcon>
    ),
  },
  {
    title: "Dados e Suporte",
    description: "Seus arquivos protegidos e ajuda quando você mais precisa.",
    items: [
      "Backup e transferência de dados",
      "Suporte remoto",
    ],
    icon: (
      <SectionIcon>
        <path
          d="M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Z"
        />
        <path d="M4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7" />
        <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
      </SectionIcon>
    ),
  },
  {
    title: "Pequenos Negócios",
    description: "Suporte básico de tecnologia para manter o essencial funcionando.",
    items: [
      "Atendimento básico de tecnologia para pequenos negócios",
    ],
    icon: (
      <SectionIcon>
        <rect x="3" y="8" width="18" height="12" rx="2" />
        <path d="M8 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </SectionIcon>
    ),
  },
];

const steps = [
  {
    title: "Entre em contato",
    description: "Você explica sua necessidade ou o problema do equipamento.",
  },
  {
    title: "Análise",
    description: "Avaliamos o equipamento ou a situação descrita.",
  },
  {
    title: "Diagnóstico e orçamento",
    description: "Apresentamos o problema identificado e os serviços necessários.",
  },
  {
    title: "Aprovação",
    description: "O serviço só é executado depois da sua aprovação.",
  },
  {
    title: "Execução",
    description: "O atendimento é realizado conforme o combinado.",
  },
  {
    title: "Conclusão",
    description: "Você recebe as informações sobre o serviço realizado.",
  },
];

export function ServiceSections() {
  return (
    <>
      <section
        className="section section--tight"
        aria-labelledby="beneficios-titulo"
      >
        <div className="container">
          <h2 id="beneficios-titulo" className="sr-only">Benefícios</h2>
          <div className="grid grid--4">
            {benefits.map(({ title, description, icon }) => (
              <div className="benefit reveal" key={title}>
                <span className="benefit__icon">{icon}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="servicos" className="section section--alt">
        <div className="container">
          <div className="section-head">
            <h2>Serviços</h2>
            <p>
              Atendimento sob avaliação prévia. O orçamento é definido após o
              diagnóstico do equipamento ou da necessidade.
            </p>
          </div>

          <div className="grid service-grid">
            {services.map(({ title, description, icon, items }) => (
              <article className="card service-card reveal" key={title}>
                <header><span className="service-card__icon">{icon}</span><h3>{title}</h3></header>
                <p>{description}</p>
                <ul>
                    {items.map((item) => {
                      const topic = serviceTopics[item];
                      return (
                        <li key={item}>
                          {topic && whatsappAvailable ? (
                            <a className="text-link" {...whatsappLink(topic)} data-event="service_interest">
                              {item}
                            </a>
                          ) : item}
                        </li>
                      );
                    })}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="como-funciona" className="section">
        <div className="container">
          <div className="section-head section-head--center">
            <h2>Como funciona</h2>
            <p>
              Um processo simples, do primeiro contato até a conclusão do
              serviço.
            </p>
          </div>

          <ol className="process" role="list">
            {steps.map(({ title, description }, index) => (
              <li className="process-step" key={title}>
                <span className="process-step__index" aria-hidden="true">{index + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
