# Roteiro de revisão visual

Implementação funcional em revisão. Aprovação visual pendente pelo responsável. Pull Request mantido em rascunho. Merge e publicação bloqueados até autorização expressa.

## Ambiente

1. Use Node.js 24, execute `npm ci` e `npm run dev` e abra `http://localhost:3000`.
2. Use o `.env.local` já configurado para `mcostatech-dev` e a conta administrativa de teste. As novas operações exigem as migrations comerciais aplicadas nesse ambiente. Use ordens, identificação, referências e termos fictícios. Se precisar simular uma contratação, publique em desenvolvimento uma versão intitulada **Termos fictícios** com identificação sintética pelo painel de teste.
3. Use uma janela separada para o cliente. Cole o link de teste diretamente no navegador e confirme os seis dígitos da fixture. Use um código de decisão distinto somente ao testar aprovação.

## Telas para revisar

| Área | Rotas e estados |
| --- | --- |
| Site | `/`, `/privacidade` e uma URL inexistente. Confira menu, FAQ, contatos, consentimento e a identificação de minuta. |
| Acesso administrativo | `/admin/login`, `/admin/recuperar`, `/admin/redefinir-senha` e o fluxo pelo callback `/admin/autenticacao/retorno`. Use apenas a conta de desenvolvimento e sua caixa de teste. |
| Painel | `/admin`, `/admin/clientes`, `/admin/clientes/novo`, `/admin/clientes/[id]`, `/admin/equipamentos`, `/admin/equipamentos/novo` e `/admin/equipamentos/[id]`. |
| Ordens | `/admin/ordens`, `/admin/ordens/nova`, `/admin/ordens/[id]` e `/admin/ordens/[id]/previa`. Revise abertura, versões, prazo aguardando recebimento, expiração, decisão, solicitações, devolução, guarda, backup e filtros de pendências. |
| Operação | `/admin/comunicados` e `/admin/configuracoes`. Revise expediente, estimativa, minuta, identificação e política de guarda desabilitada e autorizada, usando apenas dados fictícios. |
| Cliente | `/rastreamento`, o link `/rastreamento/acesso` e `/rastreamento/ordem`. Teste consulta, verificação inválida e válida, orçamento, termos, protocolo, datas de retirada, garantia, contato e encerramento. |
| Impressão | Na prévia e no portal, use **Imprimir ou salvar PDF** e A4. Confira quebra entre páginas, totais, termos e ausência de controles e credenciais. |

Em cada tela use 320–390 px (celular), 768–1024 px (intermediário) e 1440 px ou mais (desktop). Alterne claro e escuro e navegue com Tab, Shift+Tab, Enter e Escape. Confira que campos e mensagens permanecem legíveis com zoom e que datas e valores extensos não causam rolagem horizontal. Ao registrar uma observação, anote a rota, dimensão, tema e estado da ordem fictícia.

## Refinamento da landing e do painel

- Na landing, navegue para baixo e para cima pelos links da navbar e use voltar no navegador. Confira título visível, fechamento do menu móvel, ícones centralizados, quatro cards em uma, duas e quatro colunas e a conexão sequencial de **Como funciona**. Com JavaScript desligado ou movimento reduzido, confira as seis etapas estáticas. A ligação com o Perfil da Empresa no Google fica em **Contato**. A seção de avaliações depende de três avaliações autorizadas.
- Na configuração que contém o GA4, verifique o banner nos dois temas, inclusive perto da área segura e da barra móvel de WhatsApp. Recuse, recarregue e confira o rodapé. Abra **Preferências de cookies**, aceite e revogue de novo. Use os passos de teste interceptado para evitar enviar eventos de revisão ao GA4.
- Na **Visão geral**, em **Ordens** e em **Equipamentos**, confirme a coluna Cliente e o link para o cadastro. Em um celular, cada registro apresenta os rótulos das colunas junto aos valores. Teste os filtros e a paginação. Na tela de login confira a alternância da senha e a recuperação. Na entrada do rastreamento confira a mensagem contextual de WhatsApp.
- As capturas desta rodada ficaram em `test-results/refinamento-v2/`, com variantes `light` e `dark`, relatório Lighthouse e PDF A4. As telas privadas nas capturas usam apenas respostas fictícias. [Resultados](TESTES.md#refinamento-visual-e-auditoria-de-19122026)
