# Operação da MCosta Tech

O responsável aprovou a interface, os fluxos e as condições comerciais. A vigência dos documentos definitivos depende do preenchimento da identificação e da revisão indicada no [roteiro de publicação](PUBLICACAO.md).

## Abertura e acompanhamento

Em **Ordens → Nova ordem**, selecione ou cadastre cliente e equipamento, registre o recebimento e revise a ficha. A confirmação mostra o PIN da ordem. Use **Copiar PIN** nesse momento e entregue-o separadamente do link, por canal autorizado. O painel mantém o cadastro manual das especificações técnicas.

Em **Acompanhamento do cliente**, use **Mostrar código e link** para reenviar o link permanente. A mensagem preparada orienta a informar o PIN recebido separadamente. A reemissão em **Gerar PIN de acesso** ou **Redefinir PIN de acesso** encerra as sessões da ordem e mantém o link. O PIN anterior é substituído. A ação fica registrada no histórico sem o valor do PIN. Ordens antigas precisam receber um PIN antes que o cliente retome a consulta. Use o botão de bloqueio em incidentes que exijam desativar o link.

O cliente informa o PIN na tela de acompanhamento. A sessão comum expira em 30 minutos, com opção explícita de até 24 horas no dispositivo lembrado. **Encerrar consulta** revoga a sessão atual. A credencial de decisão continua separada do PIN. Na prévia e no portal, a impressão A4 inclui somente dados liberados ao cliente.

## Antes de ofertar ou contratar

A MCosta Tech atende em endereço fixo e em domicílio como prestador pessoa física. Em **Configurações operacionais → Identificação do prestador**, o responsável preenche nome civil, CPF e endereço físico diretamente no painel autenticado. O sistema inclui essa identificação somente na versão dos termos expressamente liberada para contratação. A minuta de privacidade continua sem data de vigência.

Para liberar a emissão de orçamentos, acesse **Configurações operacionais → Termos de serviço** após completar a identificação. Informe o texto aprovado, marque **Texto e identificação aprovados expressamente pela MCosta Tech** e clique em **Publicar versão**. Em seguida, volte à ordem em uma etapa que permita orçamento. Cada nova versão mantém o PIN da OS e exige registro do recebimento para iniciar o prazo de decisão.

Confira os dados que precisam constar da oferta e dos meios de contato, a apresentação das condições, a guarda de uma cópia do contrato e o fluxo de confirmação de solicitações. A revisão jurídica deve cobrir a identificação, as informações de contratação eletrônica, o direito de arrependimento e a proporcionalidade da taxa em relação ao custo de guarda. [CDC, arts. 26, 40 e 49](https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm) · [Decreto 7.962/2013](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm)

## Configuração e orçamento

- O expediente inicial é de segunda a sexta das 9h às 19h e sábado das 9h às 15h, no fuso de São Paulo. A migration preserva dias já configurados. Domingos e feriados são sob agendamento. Cadastre datas confirmadas de feriados e recessos em **Períodos sem expediente** para que as estimativas as excluam.
- O diagnóstico é gratuito. Pix, débito e crédito podem ser ofertados, e a condição padrão é pagar ao concluir. No orçamento, discrimine serviços, peças, quantidade, valor unitário, subtotal, descontos e despesas informadas. Registre parcelamento só quando oferecido e mantenha os dados de cartão fora da aplicação.
- A emissão grava os termos definitivos vigentes, a validade configurada e as condições da versão. Use **Recebimento do orçamento** para registrar data, canal e referência depois que o cliente confirmar o recebimento. O prazo inicial é de sete dias corridos, calculado pelo PostgreSQL no fuso de São Paulo, até o fim da data limite. A emissão e a consulta por si só deixam o prazo em espera.
- Para prorrogar ou alterar a oferta, emita nova versão. As versões anteriores e suas decisões permanecem no histórico administrativo. O portal mostra a versão vigente e permite imprimir ou salvar em PDF os seus itens, termos e decisão. Preserve uma cópia da versão aceita quando entregar o documento ao cliente. A aprovação mantém a credencial independente.
- Início e conclusão previstos, disponibilidade de peças e condições específicas ficam separados das datas efetivas. A estimativa por expediente continua disponível para planejamento interno.

## Solicitações, devolução e garantia

1. Na sessão autorizada do portal, o cliente pode pedir cancelamento, exercer o arrependimento ou solicitar garantia. A justificativa é opcional. O portal informa imediatamente o protocolo, que também aparece no histórico de solicitações da ordem.
2. Em **Ordens → Pendência → Solicitações em aberto**, localize os registros. Informe a comunicação ao cliente, a devolução e eventual restituição cabível. O PostgreSQL ordena as operações concorrentes na mesma OS e impede o início da manutenção enquanto houver cancelamento ou arrependimento em atendimento. Registre a situação final e use a transição existente quando a OS precisar ser cancelada.
3. Durante diagnóstico, recusa ou antes do início de um orçamento aprovado, siga a condição de ausência de cobrança. Após início, analise os serviços e custos previamente autorizados, os direitos aplicáveis e eventual restituição. No arrependimento aplicável, preserve os direitos legais. A aplicação registra as providências, sem integração financeira ou multa fixa.
4. A garantia de 90 dias para serviços e produtos duráveis é exibida como referência após entrega ou conclusão aplicável. Uma solicitação pode ser protocolada mesmo após a data de referência. A equipe deve considerar defeitos ocultos, reclamações e os demais direitos na análise.

## Retirada, guarda e armazenamento

- Depois de o equipamento estar realmente disponível, registre a primeira comunicação com data, canal e referência. Isso vale também para ordens recusadas ou canceladas prontas para devolução. O prazo padrão de retirada é de **60 dias corridos** a partir da comunicação. Registre lembretes e prorrogações pelo painel e confirme a data efetiva da retirada ou devolução. As datas e as justificativas ficam no histórico administrativo.
- Em **Guarda e armazenamento**, o valor inicial de referência é **R$ 2,50 por dia corrido** depois de **15 dias gratuitos**. A política começa desabilitada. Antes de ativar, publique termos definitivos aprovados que cubram a guarda, informe as condições ao consumidor antes da contratação e registre a vigência. Vincule à ordem a política e a evidência do acordo prévio antes de registrar a disponibilidade. Ordens antigas, avisos sem prova e ordens sem política aplicável ficam sem cálculo.
- A contagem começa com a comunicação comprovada e termina na devolução. O dia 16 é o primeiro dia sujeito à taxa. A estimativa usa centavos inteiros e limita o cálculo automático a 60 dias de guarda, respeitando eventual limite aprovado. Aos 60 dias, a referência inicial é R$ 112,50. Com o prazo ultrapassado, organize novos contatos e análise individual. A prorrogação da retirada não aumenta esse teto de cálculo.
- Separe a estimativa de um valor efetivamente acordado. Registre isenção, suspensão ou revisão com justificativa no painel. Nenhum valor é inserido no orçamento já aceito. O fluxo é informativo e não realiza cobrança, venda, descarte ou transferência do equipamento.

## Backup de arquivos do equipamento

Registre somente situação técnica, data, responsável e justificativas. Sempre que tecnicamente possível, faça a cópia dos arquivos acessíveis antes do procedimento de risco. Informe a impossibilidade ou o risco relevante antes de prosseguir. O sistema não recebe arquivos nem armazena a localização detalhada da cópia.

O prazo operacional de 30 dias só começa na entrega ou devolução efetiva. Use o filtro de backups para acompanhar vencimentos. Registre exceções autorizadas e confirme a exclusão ou devolução definitiva depois de executá-la pelo procedimento seguro da empresa. O prazo aplica-se aos arquivos copiados do cliente. A recuperação do banco segue o [guia de backup operacional](BACKUP-E-RECUPERACAO.md).

## Validação de privacidade e publicação

A equipe confirmou a região do Supabase de produção no Canadá e a de desenvolvimento nos Estados Unidos pela CLI. Os parâmetros do Resend foram conferidos no Supabase. Confirme no painel e na documentação dos prestadores o escopo do tratamento, regiões, suboperadores e os mecanismos de transferência internacional aplicáveis antes da publicação. Revise os prazos de conservação, procedimentos de titulares e a identificação legal. A minuta e o roteiro técnico não certificam conformidade jurídica. A hospedagem deve permitir o uso comercial. [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) · [Regulamento de transferência internacional](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024) · [Regras da Vercel](https://vercel.com/docs/limits/fair-use-guidelines)
