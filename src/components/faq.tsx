const questions = [
  {
    question: "Como solicito um orçamento?",
    answer: "Entre em contato e descreva o problema do equipamento. Após a análise, explicamos o diagnóstico e apresentamos o orçamento para sua aprovação.",
  },
  {
    question: "Vocês atendem computadores e notebooks?",
    answer: "Sim. A MCosta Tech trabalha com manutenção e suporte para desktops e notebooks.",
  },
  {
    question: "Vocês fazem formatação?",
    answer: "Sim. A formatação inclui reinstalação do Windows e os procedimentos definidos no serviço contratado.",
  },
  {
    question: "Backup está incluído na formatação?",
    answer: "Não automaticamente. O backup deve ser solicitado e combinado previamente.",
  },
  {
    question: "Vocês fazem recuperação de dados?",
    answer: "Não oferecemos recuperação avançada de dados neste momento.",
  },
  {
    question: "Vocês instalam programas?",
    answer: "Sim, desde que o software seja legítimo e possua licença válida quando necessária.",
  },
  {
    question: "Vocês atendem pequenos negócios?",
    answer: "Sim. A MCosta Tech presta suporte básico de tecnologia para pequenos negócios dentro dos serviços atualmente oferecidos.",
  },
  {
    question: "Vocês fazem suporte remoto?",
    answer: "Sim, quando o problema puder ser analisado ou resolvido remotamente.",
  },
  {
    question: "Vocês fornecem peças?",
    answer: "Pode haver duas possibilidades: você compra a peça indicada, ou a MCosta Tech realiza a aquisição após aprovação.",
  },
  {
    question: "Qual é a região de atendimento?",
    answer: "O atendimento local é em Sorocaba, São Paulo. Também avaliamos a possibilidade de suporte remoto conforme o problema.",
  },
];

export function Faq() {
  return (
    <section id="duvidas" className="section section--alt">
      <div className="container">
        <div className="section-head">
          <h2>Dúvidas frequentes</h2>
        </div>
        <div className="accordion">
          {questions.map(({ question, answer }, index) => {
            const id = `faq-${index + 1}`;
            return (
              <details className="accordion-item" key={id}>
                <summary className="accordion-trigger" id={`${id}-trigger`}>
                  <h3>
                    {question}
                    <span className="accordion-trigger__icon" aria-hidden="true">+</span>
                  </h3>
                </summary>
                <div className="accordion-panel" id={id}>
                  <div className="accordion-panel__inner">
                    <p>{answer}</p>
                  </div>
                </div>
              </details>
            );
          })}
        </div>
      </div>
    </section>
  );
}
