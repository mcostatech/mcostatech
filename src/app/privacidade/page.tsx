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
      <h2>Responsável pelo tratamento</h2>
      <p>A MCosta Tech presta serviços de informática por meio de pessoa física. O canal de privacidade é{" "}
        <a className="text-link" {...contactLinks.email}>{contact.email}</a>.
        A identificação legal do responsável será complementada antes da publicação definitiva.</p>
      <h2>Informações tratadas</h2>
      <p>Conforme o atendimento, podemos tratar nome, CPF quando necessário, telefone, e-mail, dados necessários para a visita,
        características e série do equipamento, relatos, diagnósticos, orçamentos, autorizações, histórico e dados técnicos de segurança.</p>
      <h2>Finalidades</h2>
      <p>Usamos esses dados para identificar clientes, responder a solicitações, elaborar ordens e orçamentos, executar e acompanhar serviços,
        atender garantias, proteger acessos, cumprir obrigações e exercer direitos. A base legal depende da finalidade, como procedimentos
        preliminares solicitados pelo titular, execução contratual, obrigação legal ou consentimento quando aplicável.</p>
      <h2>Ordens de serviço e acompanhamento</h2>
      <p>O portal usa um código individual, verificação de informações cadastrais e sessão temporária restrita à ordem.
        Guarde os links e códigos recebidos. As decisões sobre orçamentos preservam versão, valor, resultado, data e origem.</p>
      <h2>Arquivos e backups do equipamento</h2>
      <p>O acesso a arquivos fica limitado ao atendimento técnico autorizado. Quando tecnicamente possível, os arquivos necessários
        são copiados antes de procedimentos com risco de perda. As cópias ficam sob acesso restrito por 30 dias após a entrega
        e são eliminadas com segurança, salvo conservação excepcional justificada e permitida. Os arquivos são usados para o atendimento.</p>
      <h2>Serviços externos</h2>
      <p>A operação utiliza hospedagem, Supabase, Resend e Google Analytics, conforme a finalidade. WhatsApp, Instagram e e-mail
        são canais de contato. Quando necessário ao serviço autorizado, compartilhamos apenas os dados necessários com prestadores técnicos envolvidos.
        A infraestrutura pode tratar dados fora do Brasil, observados os requisitos aplicáveis à transferência internacional.</p>
      <h2>Preferências e medição</h2>
      <p>O navegador guarda sua escolha de tema. Quando a medição estiver
        configurada, o Google Analytics só é carregado na página inicial após
        aceite. A medição conta visualizações da página inicial e interações
        com os serviços e canais de atendimento. Você pode aceitar, recusar ou alterar a preferência no rodapé da página inicial.
        A medição fica restrita à página inicial.</p>
      <h2>Segurança</h2>
      <p>O sistema usa autenticação, controle de acesso, credenciais protegidas, comunicação criptografada e políticas de segurança
        do banco para reduzir riscos de acesso, alteração ou divulgação indevida.</p>
      <h2>Retenção dos registros operacionais</h2>
      <p>Cadastros, ordens e autorizações seguem as finalidades do serviço, os deveres legais, as garantias e a preservação de direitos.
        O prazo dos arquivos do equipamento é separado da retenção comercial e do backup de recuperação do sistema.
        Dados sem finalidade legítima serão eliminados ou anonimizados, quando aplicável.</p>
      <h2>Solicitações sobre seus dados</h2>
      <p>Para solicitar informações, acesso, correção, bloqueio, eliminação, revogação do consentimento ou outros direitos aplicáveis,
        observadas as hipóteses de conservação previstas em lei, escreva para{" "}
        <a className="text-link" {...contactLinks.email}>{contact.email}</a>.</p>
      <h2>Atualizações</h2>
      <p>Esta política pode ser atualizada para refletir mudanças nos serviços, nas tecnologias, nos procedimentos ou nas normas aplicáveis.</p>
      <div className="hero__actions"><Link className="btn btn--secondary" href="/">Voltar ao início</Link></div>
    </main>
  );
}
