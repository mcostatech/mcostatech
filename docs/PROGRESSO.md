# Progresso

| Fase | Estado | Evidências e pendências |
| --- | --- | --- |
| 0 | Concluída | Branch `feature/migracao-nextjs` sobre `56184d9`, com a migração local preservada. Node 24.22.3, App Router e Next.js 16.5.3 confirmados por build, lint e TypeScript. |
| 1 | Concluída localmente | Formulário institucional removido. WhatsApp `5551997783444` confirmado, links contextualizados no HTML e avaliações direcionadas ao perfil indicado. |
| 2 | Validada em laboratório | SEO local, imagem social, sitemap, robots, 404, fonte local, cabeçalhos e revisão de contraste. Chrome, Edge, axe e Lighthouse registrados em TESTES.md. |
| 3 | Parcialmente validada | Consentimento passou com GA4 interceptado. A propriedade GA4 e a aprovação da minuta de privacidade dependem do responsável. |
| 4 | Concluída | Especificação da área do cliente atualizada com a referência visual, aprovação direta, termos, comunicados, calendário e impressão. |
| 5 | Migrations aplicadas e verificadas no Supabase | Seis versões simuladas, autorizadas, aplicadas e confirmadas no histórico de `mcostatech-dev` (`tjbzqqouyacoumukqdzl`). Hash registrado. RLS, grants e RPCs anônimas conferidos no catálogo e na API. |
| 6 | Validada para entrada e recuperação | Auth de e-mail habilitado, cadastro público desabilitado e callback local autorizado configurado no Supabase de desenvolvimento. Usuário confirmado vinculado ao perfil administrativo. O responsável confirmou login, saída, recuperação e novo login no Next.js local. A renovação por expiração de sessão segue pendente. |
| 7 | Validada em desenvolvimento | O SQL remoto e o navegador confirmaram criação de ordens, versionamento dos termos, valor do orçamento e aprovação com credencial independente. |
| 8 | Validada em desenvolvimento | O navegador conectado ao Supabase confirmou verificação, sessão restrita, dispositivo lembrado, preservação do código, entrega e PDF A4. Revogação e expiração passaram na suíte SQL. |
| 9 | Validada localmente e em desenvolvimento | Instalação limpa, lint, TypeScript, build, testes de regras e navegador, Lighthouse, verificação remota do banco e fluxo integrado. Preview e aparelhos físicos seguem pendentes. |
| 10 | Preview bloqueado pelo plano atual | O GitHub confirmou que o repositório é público. O responsável confirmou o plano Hobby na Vercel, reservado a uso pessoal e não comercial. O guia de Preview descreve a configuração quando houver um plano compatível já disponível. |

O calendário e os termos começam sem valores cadastrados, conforme decisão do responsável. A aprovação direta fica disponível apenas para orçamento atual, válido, com termos publicados, sessão da ordem e credencial de decisão vigente.

## Retomada

- **Grupos 1 e 2 concluídos.** A URL foi conferida e a credencial foi gerada no `.env.local` ignorado pelo Git, preservando as demais variáveis. A busca no workspace por referências ao ID anterior não encontrou ocorrências.
- **Grupo 3 concluído.** A API de gerenciamento respondeu HTTP 403 antes do login. Após o login autorizado, a CLI 3.7.0 encontrou o histórico remoto vazio, simulou seis migrations e, com aprovação explícita, aplicou as seis e registrou o hash. O histórico remoto corresponde aos arquivos locais. O destino foi passado por ID em cada comando. A etiqueta `production` da CLI identifica o banco principal do projeto Supabase `mcostatech-dev`.
- **Grupo 4 concluído na origem de desenvolvimento.** O responsável autorizou `http://localhost:3000`, criou o usuário de teste e confirmou os fluxos de login e recuperação. A CLI registrou o callback, desabilitou o cadastro público e vinculou o administrador. A validação ponta a ponta foi concluída na auditoria final. O Preview comercial aguarda um plano compatível e autorização de deploy. Consulte [configuração externa](CONFIGURACAO-EXTERNA.md), [Preview](PREVIEW-VERCEL.md) e [resultados de testes](TESTES.md).

## Refinamento do painel e do portal

As migrations 007, 008 e 009 estão aplicadas no `mcostatech-dev` após simulações e autorizações específicas. A 009 corrigiu a ambiguidade encontrada no teste de duplicidade da abertura. O teste SQL passou após a correção e reverteu os cadastros, as ordens e a credencial técnica fictícia. A API confirmou limitação persistente com sete chamadas concorrentes e rejeitou a abertura antiga.

O painel recebeu menu responsivo e tema compartilhado, indicadores, tabelas e abertura de OS em quatro etapas. O portal exige seis dígitos do cadastro, usa sessões escopadas e mantém a credencial de decisão independente. A conferência final encontrou a ordem existente, um código ativo recuperável e um evento de importação do código legado. A chave de criptografia de desenvolvimento foi gerada no ambiente local ignorado. A validação em Preview permanece condicionada ao plano da Vercel.

## Linha do tempo do atendimento

A seção passou a conectar as etapas horizontalmente em telas largas e verticalmente no celular. A data de conclusão usa o recebimento, a entrega ou uma transição registrada. Retornos para etapas anteriores reabrem as etapas posteriores. Aprovação pendente e espera por peças têm destaque próprio. A seção usa ícones, textos e foco nativo no histórico, com movimento reduzido respeitado.

Lint, TypeScript, sete testes unitários e nove resultados no Chrome passaram. A ordem foi verificada em 26 larguras. O axe não apontou violações na seção em desktop e mobile nos dois temas. As capturas usam uma ordem fictícia e estão em `test-results/timeline`.

## Auditoria final da v2.0

Em 18/12/2026, a busca automática de especificações foi registrada como cancelada. O fluxo manual preservou os dados existentes e passou a organizar processador, memória, armazenamento, vídeo e sistema operacional no cadastro, no portal e na impressão, com o mesmo campo do banco.

O Chrome conectado ao `mcostatech-dev` completou sete grupos de verificações com dados fictícios. O histórico confirmou as migrations 001 a 009. O SQL de refinamento foi executado em desenvolvimento e as fixtures SQL foram revertidas. A auditoria local registrou oito testes de regras e nove testes de navegador aprovados. Consulte [resultados e evidências](TESTES.md#auditoria-final-da-v20).

O responsável confirmou que o envio da branch de trabalho fica fora do deploy automático. URL e chave publicável de produção foram guardadas em arquivo local ignorado. As demais configurações de produção, os textos comerciais e a decisão de liberação seguem conforme [PUBLICACAO.md](PUBLICACAO.md).
