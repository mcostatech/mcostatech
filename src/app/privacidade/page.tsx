import type { Metadata } from "next";
import Link from "next/link";
import { contact, contactLinks, siteUrl } from "../../lib/contact";

export const metadata: Metadata = {
  title: "Privacidade",
  alternates: { canonical: new URL("/privacidade", siteUrl).href },
  robots: { index: false, follow: true },
};

export default function PrivacyPage() {
  return (
    <main className="container section legal-copy">
      <h1>Privacidade</h1>
      <p>Minuta para revisão da MCosta Tech.</p>
      <h2>Dados do atendimento</h2>
      <p>Ao entrar em contato, você pode informar seu nome, formas de contato,
        detalhes do equipamento e informações necessárias para solicitar um
        orçamento. A MCosta Tech usa essas informações para responder, organizar
        o atendimento e acompanhar o serviço.</p>
      <h2>Serviços externos</h2>
      <p>Os links de contato levam ao WhatsApp, Instagram, e-mail ou Perfil da
        Empresa no Google. Esses serviços aplicam suas próprias práticas de
        privacidade.</p>
      <h2>Ordens de serviço e acompanhamento</h2>
      <p>A área administrativa registra informações necessárias ao atendimento.
        A consulta do cliente usa uma credencial restrita à sua ordem, com uma
        sessão temporária. Decisões de orçamento registram versão, valor,
        resultado, data e origem para preservar o histórico da autorização.</p>
      <h2>Preferências e medição</h2>
      <p>O navegador guarda sua escolha de tema. Quando a medição estiver
        configurada, o Google Analytics só é carregado na página inicial após
        aceite. A medição conta visualizações da página inicial e interações
        com os serviços e canais de atendimento. Você
        pode recusar ou alterar a preferência no rodapé da página inicial.</p>
      <h2>Solicitações sobre seus dados</h2>
      <p>Para solicitar informações, correção ou exclusão, escreva para{" "}
        <a className="text-link" {...contactLinks.email}>{contact.email}</a>.</p>
      <div className="hero__actions"><Link className="btn btn--secondary" href="/">Voltar ao início</Link></div>
    </main>
  );
}
