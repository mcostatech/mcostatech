# Especificação funcional da área do cliente

A referência visual orienta a hierarquia e a organização em cartões. O desenho usa exclusivamente o logotipo, a tipografia, os tokens e a linguagem da MCosta Tech. A linha do tempo usa lista horizontal com etapas que se adaptam em telas largas e disposição vertical no celular. Os textos indicam etapa atual, registrada ou futura. O histórico é a evidência de que uma etapa ocorreu.

## Consulta e apresentação

O cliente digita o código permanente em `/rastreamento` ou abre o link individual `/rastreamento/acesso#<codigo>`. Pelo link, o código já está preenchido e o navegador remove o fragmento da barra de endereço. O cliente informa somente os seis primeiros dígitos do CPF ou os seis últimos dígitos do WhatsApp cadastrado. A mesma entrada aceita as duas opções e preserva zeros à esquerda. O servidor valida a combinação e só então abre `/rastreamento/ordem`.

A sessão dura 30 minutos. Em um dispositivo de confiança, o cliente pode optar por lembrar aquela ordem por até 30 dias, respeitando a validade de um código legado. Encerrar o acesso revoga a sessão. Se o link pertencer a outra ordem, a verificação é solicitada novamente. O número administrativo identifica o atendimento visualizado.

A página tem cabeçalho, status com orientação e data registrada, etapas, comunicados vigentes, datas previstas e efetivas, equipamento, informações autorizadas, orçamento com itens, anotações autorizadas e termos versionados. A identificação do atendimento é feita por número da ordem e equipamento. Contatos do cliente, identificação interna e registros técnicos permanecem no painel.

Os marcadores do fluxo usam os estados persistidos e eventos de orçamento. Aguardo de peças, recusa e cancelamento são estados alternativos. O progresso mostra etapas registradas, sem inferir tempo. Datas sem informação ficam como “A confirmar” quando relevantes.

## Abertura pelo administrador

O fluxo tem quatro etapas. O administrador seleciona ou cadastra um cliente, escolhe um equipamento desse cliente ou cadastra outro, registra o recebimento e revisa a ordem. O CPF é opcional. Telefone com DDD e CPF são normalizados. Um possível duplicado exige confirmação explícita, pois o mesmo telefone pode ser compartilhado por pessoas diferentes.

O cadastro manual guarda o tipo, o fabricante, o modelo, o número de série e as especificações inseridas pelo técnico. Processador, RAM, armazenamento, placa de vídeo e sistema operacional ganharam campos identificados. Textos anteriores continuam disponíveis como outras especificações. A prévia, o acompanhamento e a impressão mostram a mesma projeção autorizada. A consulta automática e a origem de fábrica obtida de provedores ficaram no escopo cancelado.

A abertura confirma cliente, equipamento, ordem, status **Recebido**, histórico e código de consulta na mesma transação. Voltar entre etapas mantém os dados. O envio tem um identificador de solicitação que permite repetir a operação com segurança. Campos internos são preenchidos no recebimento e só a versão pública autorizada aparece no portal.

O código é automático e permanente em ordens novas. Em ordens antigas, o código e o prazo ficam preservados. Um administrador pode importar o mesmo código a partir do link original, se ele ainda estiver válido. O servidor confere o hash existente antes de permitir o compartilhamento repetido. O bloqueio excepcional exige motivo e invalida as sessões vinculadas.

## Aprovação direta

O administrador pode emitir uma credencial de decisão separada, associada à versão vigente do orçamento com termos publicados. O cliente precisa estar com a sessão de consulta da ordem, informar a credencial e confirmar a decisão. A transação verifica versão, validade, termos, estado, sessão e credencial, e grava valor, versão, termos, origem e data. Emitir nova versão suspende a execução dos itens ainda dependentes de decisão, mantendo o histórico. O registro manual continua disponível.

O painel administra campos autorizados e internos, equipamento, calendário, comunicados, termos, orçamentos e permissões de consulta. A prévia usa a mesma projeção pública e o mesmo componente da consulta. A impressão nativa em A4 remove controles e credenciais.

Consulte as [condições comerciais e o expediente aprovados](CONDICOES-COMERCIAIS.md). Uma versão comercial do orçamento só recebe aprovação após confirmação documentada do recebimento e dentro do prazo. O portal registra solicitações com protocolo, em uma sessão restrita à ordem, e mostra datas de retirada e garantia quando pertinentes. A impressão usa os valores, condições e termos da versão exibida.

O histórico de versões fica no painel, assim como a prova da comunicação, as exceções e o registro de backup dos arquivos. A publicação dos termos definitivos e a ativação de uma política de armazenamento dependem de autorização do responsável.
