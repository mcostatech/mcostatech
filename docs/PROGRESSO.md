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

## Pré-verificação do Supabase de produção

- A Supabase CLI 3.7.0 confirmou `mcostatech-prod`, região `ca-central-1`, ativo. O catálogo mostrou PostgreSQL 17.12 com `pgcrypto` instalado, Auth disponível e nenhum objeto operacional nos esquemas `public` e `private`. O usuário de Auth indicado foi encontrado com e-mail confirmado. O vínculo em `public.administrators` depende da aplicação do esquema.
- O histórico remoto está vazio. A simulação, com referência explícita, listou as migrations 001 a 009 em ordem, sem seeds nem papéis adicionais. A aplicação aguarda autorização específica. O dry-run compara o histórico e a fila de arquivos.
- O Auth respondeu HTTP 200 com provedor de e-mail ativo, login anônimo desabilitado e cadastro público habilitado. A simulação de configuração incluiu o callback oficial. Site URL, limites e SMTP completo ainda carecem de confirmação. O cadastro público deve ser desabilitado antes da publicação.
- O DNS público confirmou nameservers da Vercel, os dois CNAME de envio e a presença de TXT de verificação do Google. A verificação no painel do Resend e a titularidade no Search Console aguardam confirmação nos respectivos serviços.
- `.env.local` e `.env.production.settings` permanecem ignorados e apontam para projetos diferentes. A cópia local de produção contém a URL e a chave publicável. Credenciais técnicas, valores do painel da Vercel e entrega de e-mail de produção seguem pendentes de verificação.

## Migrations de produção

- Após autorização específica, a Supabase CLI 3.7.0 reapresentou as nove versões no dry-run e aplicou 001 a 009 exclusivamente em `mcostatech-prod`. O histórico posterior corresponde aos nove arquivos locais. A aplicação excluiu seeds, papéis adicionais e alterações no Vault.
- O catálogo confirmou 12 tabelas públicas com RLS, 22 políticas de perfil ativo, seis tabelas privadas, 18 chaves estrangeiras, 101 constraints e 40 índices válidos. Sete RPCs estão disponíveis a `anon` e as 12 tabelas públicas rejeitaram a consulta direta pela API com HTTP 401 e código `42501`.
- Nesta rodada, o usuário de Auth com e-mail confirmado foi preservado e as tabelas operacionais verificadas começaram vazias, incluindo perfis administrativos e o hash do gateway.

## Provisionamento do Auth e do gateway em produção

- Após autorização específica, a CLI alterou somente `auth.enable_signup` em `mcostatech-prod`. O endpoint público do Auth retornou HTTP 200 com cadastro público e login anônimo desabilitados e provedor de e-mail habilitado.
- O usuário de Auth confirmado foi vinculado como administrador ativo, com o nome operacional Matheus Costa. O banco tem um perfil administrativo e zero ordens de serviço após a validação.
- O segredo exclusivo do gateway foi guardado no arquivo local ignorado `.env.production.settings`, com permissões restritas no Windows. O banco tem apenas o digest SHA-256, conferido em consulta somente leitura. O `.env.local` de desenvolvimento foi preservado.
- A configuração remota confirmou Site URL, callback, SMTP habilitado, host `smtp.resend.com`, porta 465, usuário `resend`, remetente `no-reply@mail.mcostatech.com.br` e nome MCosta Tech. A entrega de recuperação por e-mail ainda precisa de teste real.

## Preparação da medição e da hospedagem

- O responsável confirmou o cadastro de `MCOSTA_TRACKING_ENCRYPTION_KEY` no ambiente **Production** da Vercel. A chave existente foi preservada. O formato e a separação em relação a desenvolvimento não foram conferidos no painel.
- O ID oficial do GA4 e `MCOSTA_AUTH_ORIGIN` foram preparados na configuração local ignorada. A landing passou a registrar uma visualização consentida por documento, preservando os eventos de contato e usando apenas a URL canônica nas chamadas. O teste do fluxo real do Google Analytics e a confirmação de todas as variáveis no painel da Vercel seguem pendentes.
- A documentação passou a indicar a Vercel como DNS autoritativo no roteiro do Search Console. Também registra backup lógico e restauração isolada no Supabase Free e os requisitos para uma avaliação futura da Cloudflare.
- A rodada registrou instalação limpa, lint, TypeScript, oito testes de regras, nove testes de navegador e build aprovados. A verificação de catálogo foi repetida em modo somente leitura no Supabase de desenvolvimento. Veja [resultados](TESTES.md#medição-consentida-e-revalidação).

## Backup lógico de produção

- Em 18/12/2026, a Supabase CLI 3.7.0 confirmou os dois projetos e o destino privado foi aprovado pelo responsável. O backup de `mcostatech-prod` usou o cliente portátil PostgreSQL 17.12, TLS com verificação do host e uma exportação lógica em leitura. O arquivo e o manifesto ficaram fora do Git, em pasta com ACL restrita e criptografia EFS verificada.
- O arquivo inclui `public`, `private`, `auth` e `supabase_migrations`. A leitura integral com `pg_restore` conferiu 46 tabelas e seus blocos de dados, 43 funções, 22 políticas, 86 índices, grants, as nove versões de migrations e o vínculo administrativo. O SHA-256 foi recalculado após finalizar o arquivo e está no manifesto privado.
- O responsável escolheu backup e verificação de integridade. Nenhuma restauração foi executada. O [roteiro de recuperação](BACKUP-E-RECUPERACAO.md) distingue a leitura do arquivo, um futuro teste isolado de PostgreSQL e a recuperação completa de Auth e aplicação.

## Condições comerciais e operação de ordens

Implementação funcional em revisão. Aprovação visual pendente pelo responsável. Pull Request mantido em rascunho. Merge e publicação bloqueados até autorização expressa.

- O painel e o portal receberam o orçamento por versão com validade a partir do recebimento, solicitações com protocolo, controle de retirada e guarda, referência de garantia e registro de backup de arquivos. Os termos e a política de privacidade seguem em minuta. A taxa de guarda começa desabilitada e depende de decisão documental e ciência prévia por ordem.
- O `mcostatech-dev` recebeu somente as migrations 010 e 011 desta rodada. A emissão encontrou uma referência SQL ambígua. A 012 corrige a referência e foi simulada exclusivamente nesse projeto. A aplicação e a repetição da suíte completa aguardam autorização específica. O Supabase de produção permanece no histórico 001 a 009.
- A transação de teste das operações que independem da emissão passou em desenvolvimento com fixtures revertidas. Lint, TypeScript, nove testes de regras, build e nove resultados de navegador passaram com fixtures locais. Consulte os [resultados](TESTES.md#condições-comerciais-e-operação-de-ordens) e o [roteiro de revisão visual](AUDITORIA-VISUAL.md). O envio dos commits fica pendente até a validação integrada da emissão e a reconfirmação do bloqueio de deploy.

## Refinamento visual e auditoria de 19/12/2026

- Landing com navegação por âncoras, serviços responsivos, conexões sequenciais nas seis etapas, seção de avaliações condicionada e escolha explícita de cookies. O painel passou a mostrar o cliente a partir da relação cadastrada. As telas de acesso usam a mesma apresentação e o rastreamento ganhou contato contextual de suporte.
- As migrations 012 e 013 foram simuladas, autorizadas e aplicadas no `mcostatech-dev`. O histórico remoto chegou a 013 e as duas suítes SQL passaram com fixtures revertidas. As 12 tabelas públicas e as nove privadas estão com RLS no desenvolvimento. O alvo de produção permaneceu fora da etapa.
- A validação registrou 11 resultados em cada navegador, Chrome e Edge, nove testes de regras, build e dependências sem alertas conhecidos. O guia de [testes](TESTES.md#refinamento-visual-e-auditoria-de-19122026) reúne as evidências. O [relatório de segurança e LGPD](AUDITORIA-SEGURANCA-LGPD.md) registra a decisão de manter a verificação de rastreamento em desenvolvimento e adiar a escolha definitiva para publicação.
