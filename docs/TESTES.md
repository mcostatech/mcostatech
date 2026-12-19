# Testes e evidências

## Comandos locais

```sh
npm ci
npm run lint
npm run typecheck
node --test tests/rules.test.mjs
npm run build
npm run test:browser
```

As suítes existentes foram preservadas. O comando `npm test` inclui testes anteriores que iniciam PostgreSQL embutido em memória e não faz parte da verificação sem banco local. O teste de navegador em laboratório usa um adaptador HTTP de dados sintéticos. A validação integrada usa exclusivamente o Supabase hospedado `mcostatech-dev`.

## Navegador

`npm run test:browser` usa Chrome local no Windows. Para escolher Edge no PowerShell, defina `MCT_BROWSER_PATH` com o caminho do executável. Em ambientes sem Chrome, pode-se instalar o Chromium do Playwright e usar sua configuração padrão.

Para exercitar consentimento com a tag interceptada, em uma cópia de teste defina `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-MCTFIXTURE` antes do build e `MCT_TEST_GA=1` antes de executar o teste. São valores sintéticos. Caso disponha do axe-core, informe o caminho para `axe.min.js` em `MCT_AXE_SCRIPT`. O teste de impressão solicita um PDF A4 ao Chromium e verifica dimensões e conteúdo visível no modo de impressão.

A validação testa larguras de 320 a 2560 px e vizinhanças de pontos de quebra, navegação por teclado, toque emulado, ausência do formulário, tema, FAQ, páginas sem JavaScript, ausência de configuração externa, cookies, noindex, no-store e no-referrer. Firefox, WebKit, dispositivos físicos, leitores de tela e concorrência em várias conexões ao Supabase dependem de uma rodada complementar.

## Resultados históricos de laboratório

| Verificação | Resultado |
| --- | --- |
| Instalação limpa | Sucesso em cópia temporária. O Windows bloqueou a remoção de um binário SWC que estava aberto no checkout. A instalação normal restaurou as dependências locais. |
| Lint, TypeScript, build | Aprovados. A rota `/` saiu estática. |
| Regras e PostgreSQL | 6 testes passaram, incluindo RLS, versão de orçamento, isolamento de sessões, auditoria, revogação e expiração. |
| Chrome 153 e Edge 159 | 8 resultados aprovados em cada execução do Node Test, incluindo a suíte principal. Os testes exercitaram 26 larguras na landing e na página da ordem e geraram um PDF A4 com conteúdo sintético. |
| axe | Zero violações nas regras WCAG testadas da landing em ambos os temas e navegadores. A auditoria inicial encontrou contraste insuficiente no slogan, corrigido com o token de cor primária. |
| npm audit | Dois avisos moderados na cadeia do ESLint. Atualização para ESLint 10.17.0 e minimatch 11.0.15. A nova auditoria retornou zero vulnerabilidades conhecidas. |
| Lighthouse 13.9.0 | Performance 100, acessibilidade 100, boas práticas 100 e SEO 100. LCP 763 ms, CLS 0 e TBT 44 ms. |

O Lighthouse mediu um build de produção local, em laboratório, antes do aceite do Analytics. A transferência observada foi de 220.906 bytes, dos quais 148.790 bytes eram scripts e 22.902 bytes eram a fonte local. A execução apontou dependências de rede e recursos bloqueantes como oportunidades de otimização. INP de campo, indexação e a comparação de performance com a versão anterior não foram medidos.

O SEO foi verificado por HTTP e no HTML local: metadados, canonical, imagem PNG de 1200 × 630, robots, sitemap e 404. O Google exige endereço físico para a elegibilidade desse tipo de resultado enriquecido do `LocalBusiness`. A organização não forneceu endereço para publicação. [Requisitos de dados estruturados](https://developers.google.com/search/docs/appearance/structured-data/local-business)

## Roteiro de validação integrada

Depois da configuração acompanhada do Supabase, verifique login, logout, recuperação de senha, sessão expirada, usuário sem perfil ativo, acesso direto às funções, operação do painel, aprovação e recusa pelo portal em duas sessões, isolamento de ordens, revogação e expiração. Execute com dados sintéticos e confirme os limites no runtime da Vercel em Preview somente depois de autorização.

## Retomada do Supabase de desenvolvimento

- Leitura remota com a chave publicável e destino confirmado. `/auth/v1/settings` respondeu HTTP 200. A consulta do SDK com limite zero a `customers` recebeu HTTP 404 com `PGRST205`, indicando que a relação ainda não está disponível no cache de esquema. A raiz OpenAPI de `/rest/v1/` retornou HTTP 401 com e sem o cabeçalho Authorization. Esses resultados verificam o alcance dos serviços, sem validar login ou operações nas tabelas.
- O cliente público inicializou com as variáveis locais. Um teste do cliente SSR com cookies vazios rejeitou sessão ausente e registrou zero chamadas de rede. No build de produção local, `/`, `/admin/login` e `/rastreamento` responderam 200 e `/admin` redirecionou para login com HTTP 307 e `no-store`. Nenhum dos HTMLs examinados continha a chave publicável, que também não apareceu nos 23 recursos de navegador verificados.
- Lint, TypeScript, seis testes automatizados e build passaram após a revisão. O teste de portal aplicou as seis migrations em PostgreSQL embutido, simulou o privilégio residual em sequências e conferiu a lista de RPCs anônimas. A raiz continuou pré-renderizada. As migrations remotas e as credenciais do Auth ficam para os próximos grupos.

## Resultados após a aplicação remota

| Verificação | Resultado |
| --- | --- |
| CLI 3.7.0 | Após o login, o histórico remoto estava vazio e a simulação listou as seis migrations sem seeds ou papéis adicionais. A aplicação autorizada terminou com sucesso e o histórico confirmou as seis versões. |
| Catálogo remoto | 12 tabelas públicas com RLS ativa, 22 políticas, cinco tabelas privadas e cinco RPCs acessíveis a `anon`. Zero grants diretos de `anon` nas tabelas públicas, zero grants sobre as tabelas privadas para `anon` e `authenticated` e zero grants residuais nas três sequências verificadas. A emissão externa de orçamento permaneceu disponível a `authenticated`, com a função interna restrita. |
| API remota | A chave publicável recebeu bloqueio nas 12 tabelas e na RPC administrativa. A listagem pública de comunicados respondeu. A credencial válida foi aceita e uma credencial divergente foi rejeitada. O limitador aceitou oito tentativas em um identificador sintético e bloqueou a nona. Código e sessão inexistentes foram rejeitados, assim como decisão sem sessão válida. |
| Verificações locais | Lint, TypeScript, quatro testes unitários e build passaram, com `/` estática. A busca pelo segredo em 31 arquivos públicos do build e de `public` não encontrou ocorrências. Nenhum banco local foi executado nesta rodada. |
| Auth de desenvolvimento | A CLI verificou a origem `http://localhost:3000`, cadastrou seu callback exato, desabilitou o cadastro público e preservou as demais opções. Após a propagação, o HTTP 200 de `/auth/v1/settings` confirmou e-mail habilitado e cadastro público desabilitado. |
| Login e recuperação | O responsável confirmou que conseguiu entrar no painel, sair, recuperar o acesso por e-mail e entrar novamente. O perfil administrativo foi vinculado somente ao usuário confirmado de desenvolvimento. |
| Fluxo SQL remoto | Uma subtransação com duas ordens fictícias validou as políticas para perfil ausente e inativo, emissão de orçamento e termos, abertura de sessões restritas, projeção sem campos privados, bloqueio de acesso cruzado, aprovação e recusa, trilha da decisão, bloqueio de versão divergente, revogação e expiração. A reversão foi confirmada para o registro fictício e para o digest sintético usado apenas na subtransação. |
| Rotas no Next.js local | A landing, o login, a recuperação e a consulta responderam HTTP 200. Sem sessão, `/admin` redirecionou para o login e `/rastreamento/ordem` redirecionou para a consulta. O callback sem código respondeu HTTP 303 para o login. As rotas privadas apresentaram `noindex` e `no-store`. A consulta apresentou `no-referrer`. |
| Chrome com Supabase remoto | Em 360 × 800 e 1440 × 900, a tela de consulta ficou sem rolagem horizontal. Código e link inválidos foram rejeitados e nenhum cookie de rastreamento foi criado. O fragmento deixou a barra de endereço e não apareceu no caminho ou na query das requisições locais observadas. |

Ao concluir essa rodada anterior, a validação no navegador ainda precisava cobrir uma ordem válida e a sessão até a decisão e a revogação. Consulte os resultados da rodada de refinamento abaixo.

## Refinamento visual e verificação de seis dígitos

| Camada | Resultado |
| --- | --- |
| Referência inicial | Lint, TypeScript, quatro testes de regras e build passaram. A suíte de navegador antiga expirou ao aguardar a abertura por link. O build tinha incorporado a URL do Supabase em vez de ler a origem do adaptador em execução. A configuração de servidor passou a ler o ambiente em runtime. |
| Migrations de desenvolvimento | 007 e 008 aplicadas após simulação e autorização. O primeiro teste SQL encontrou referência ambígua na consulta de duplicidade e reverteu a fixture. A 009 foi simulada e aplicada após autorização separada. O histórico remoto confirmou as nove migrations. |
| SQL remoto com fixtures revertidas | `supabase/tests/refinamento.sql` passou. Cobre as três combinações de cliente e equipamento, repetição da abertura, vínculo incorreto, duplicidade, rollback, busca de cliente, preservação do código, ambos os métodos com zero à esquerda, códigos e dados inválidos, bloqueio crescente, escopos de sessão, expiração, retomada, encerramento, revogação e decisão independente. |
| PostgREST remoto | Sete chamadas concorrentes para o mesmo código sintético e origem resultaram em quatro rejeições sem bloqueio e três respostas com bloqueio. Uma origem diferente permaneceu livre. A RPC antiga foi negada e a leitura sem sessão verificada retornou nulo. |
| Catálogo remoto final | Uma ordem existente, um código ativo recuperável e um evento auditado de importação do código legado. As 12 tabelas públicas mantiveram RLS, sem leitura direta de `anon`. Sete RPCs da aplicação permaneceram acessíveis a esse papel. |
| Chrome 153 com adaptador sintético | Nove resultados aprovados. Inclui menu expandido, preferência recolhida, fechamento móvel, rolagem, tema, tabela filtrada, etapas da OS, recuperação repetida do mesmo código cifrado, comunicados, os dois acessos do cliente, dispositivo lembrado, decisão e PDF A4. Foram verificadas 26 larguras na landing e na ordem. A tag GA4 foi interceptada no teste de consentimento. |
| axe-core 4.14.1 | Nenhuma violação nas regras WCAG A/AA testadas da landing, da verificação e do dashboard nos dois temas. A revisão corrigiu o contraste do rótulo de status e do item ativo no menu. |
| Verificações finais locais | Lint, TypeScript, seis testes de regras e build passaram. A rota `/` saiu estática. O rastreio em 34 arquivos públicos do build e de `public` não encontrou os dois segredos locais. |

Os testes SQL e as chamadas PostgREST usaram somente o projeto de desenvolvimento. O Chrome usou respostas fictícias e não representa um login real ou um fluxo positivo completo de navegador contra o Supabase. A suíte histórica com PostgreSQL embutido permanece no projeto e ficou fora desta rodada. Firefox, WebKit, leitores de tela e aparelhos físicos não participaram.

### Capturas de navegador e impressão

Os arquivos de teste estão em `test-results/refinamento/`, ignorado pelo Git. As páginas usaram somente fixtures. O código exibido para validar o compartilhamento ficou fora das capturas.

- Painel e menus. [Claro e expandido](../test-results/refinamento/01-dashboard-claro-menu-expandido.png), [escuro e recolhido](../test-results/refinamento/02-dashboard-escuro-menu-recolhido.png), [mobile](../test-results/refinamento/03-menu-mobile.png).
- Cliente e equipamento. [Seleção de cliente](../test-results/refinamento/04a-selecao-cliente.png), [cadastro de cliente](../test-results/refinamento/04-cadastro-cliente.png), [seleção de equipamento](../test-results/refinamento/05a-selecao-equipamento.png), [cadastro de equipamento](../test-results/refinamento/05-cadastro-equipamento.png).
- Ordem no painel. [Recebimento](../test-results/refinamento/06-recebimento.png), [revisão](../test-results/refinamento/07-revisao-ordem.png), [ordem individual](../test-results/refinamento/08-ordem-administrativa.png), [comunicados](../test-results/refinamento/09-comunicados.png).
- Verificação e acompanhamento. [Link individual](../test-results/refinamento/10-verificacao-link.png), [consulta manual](../test-results/refinamento/11-verificacao-manual.png), [desktop claro](../test-results/refinamento/12-acompanhamento-desktop-claro.png), [desktop escuro](../test-results/refinamento/13-acompanhamento-desktop-escuro.png), [mobile com orçamento](../test-results/refinamento/14-acompanhamento-mobile-orcamento.png), [ordem concluída](../test-results/refinamento/15-ordem-concluida.png), [PDF A4](../test-results/refinamento/16-ordem-a4.pdf).

## Auditoria final da v2.0

| Verificação | Resultado de 18/12/2026 |
| --- | --- |
| Instalação e dependências | `npm ci` passou em diretório limpo com Node.js 24. `npm audit` reportou zero vulnerabilidades conhecidas. |
| Código e build | Lint, TypeScript, oito testes de regras e build aprovados. `/`, privacidade, sitemap e robots são estáticos. As rotas protegidas usam renderização sob demanda. |
| Chrome 153 com adaptador sintético | Nove testes passaram. Cobertura de responsividade de 320 a 2560 px, ambos os temas, foco, toque emulado, texto a 125%, movimento reduzido, timeline, consentimento com tag interceptada e impressão. |
| axe-core | Zero violações nas regras testadas na landing e na tela inicial de rastreamento, em claro e escuro, nesta execução. As rodadas anteriores também incluíram verificações do painel e da timeline. |
| Chrome com Supabase hospedado | Sete grupos aprovados com Auth real e dados fictícios em `mcostatech-dev`. Login, cookies, cadastros, três variantes de abertura, dados persistidos, código e link preservados depois da entrega, verificação e bloqueio na quinta falha, isolamento da sessão, dispositivo lembrado, orçamento de R$ 185,00, termos versionados, decisão separada, PDF A4 e logout. |
| SQL hospedado | Histórico com as nove migrations e suíte `supabase/tests/refinamento.sql` aprovados em desenvolvimento. Catálogo com 12 tabelas públicas sob RLS, zero leituras diretas de tabelas públicas por `anon`, zero leituras diretas de tabelas privadas por `anon` e `authenticated`, sete RPCs da aplicação acessíveis a `anon` e zero funções `SECURITY DEFINER` sem `search_path` explícito. |
| Lighthouse 13.9.0 | Landing em build de produção local. Performance, acessibilidade, boas práticas e SEO com 100. LCP de 762 ms, CLS 0 e TBT de 37 ms. |

O fluxo integrado usa `node tests/remote-browser.mjs`. O script confirma a URL de desenvolvimento em `.env.local`, abre o Chrome e aguarda o login do administrador e a autorização para gravar as fixtures. Os cadastros, as ordens e a versão de termos fictícios dessa execução permanecem identificados no banco de desenvolvimento. O SQL remoto usa uma transação que reverte suas próprias fixtures. A recuperação por e-mail no ambiente de desenvolvimento foi confirmada pelo responsável em rodada anterior.

As capturas da timeline nos quatro cenários ficam em `test-results/timeline/`, com arquivos `desktop-claro.png`, `desktop-escuro.png`, `mobile-claro.png` e `mobile-escuro.png`. Em `test-results/auditoria-real/6b4f66ef/` estão o resumo integrado, as capturas das telas e o PDF A4 da ordem fictícia. O relatório Lighthouse fica em `test-results/auditoria-lighthouse/landing.json`. Esses artefatos ficam no ambiente local.

O Chrome emulou tamanhos móveis. Aparelhos físicos, leitores de tela, WebKit, INP de campo, entrega de e-mail em produção, disparo de WhatsApp, Preview protegido e o Supabase de produção ficaram fora da rodada. A suíte histórica com banco embutido foi preservada. A automação no GitHub verifica instalação, lint, tipos, regras e build em PRs para `main`, sem conexão a um banco.

## Verificações após as migrations de produção

O histórico da Supabase CLI confirmou as nove migrations em `mcostatech-prod`. A consulta em modo somente leitura conferiu 12 tabelas públicas com RLS, seis tabelas privadas, 22 políticas administrativas, 18 chaves estrangeiras e 40 índices válidos. O catálogo mostrou zero grants anônimos em tabelas ou colunas, zero grants de tabelas ou colunas privadas a `authenticated`, zero grants de sequências aos papéis da aplicação e zero funções `SECURITY DEFINER` da aplicação sem `search_path` explícito.

As 12 tabelas públicas responderam com HTTP 401 e código `42501` a consultas anônimas com limite zero. A RPC pública de comunicados respondeu HTTP 200 com lista vazia. O usuário de Auth confirmado foi preservado. Esta rodada verificou a estrutura e o acesso pela API. O fluxo de login, operação do painel e recuperação de senha em produção segue pendente.

Depois do provisionamento autorizado, o catálogo confirmou o perfil ativo do usuário com e-mail confirmado, um único hash de gateway correspondente ao segredo local e zero ordens em produção. O endpoint público de Auth retornou HTTP 200 com cadastro público e login anônimo desabilitados e provedor de e-mail ativo. A CLI confirmou origem, callback e parâmetros do SMTP. O teste de entrega de recuperação permanece pendente.

## Medição consentida e revalidação

- `npm ci` em uma cópia limpa das dependências, `npm run lint`, `npm run typecheck`, oito testes de regras e build passaram. O `npm audit` reportou zero vulnerabilidades conhecidas. A landing, o robots e o sitemap continuam pré-renderizados.
- Os nove testes no Chrome passaram com tag de teste interceptada. A suíte conferiu ausência de carregamento antes do aceite, recusa persistida, um `page_view` com URL canônica e referenciador vazio, clique de WhatsApp, preservação da escolha em outra carga, revogação, remoção do cookie de teste e ausência de duplicação após tema, âncora e novo aceite no mesmo documento. A tag ficou ausente nas rotas de rastreamento e login, inclusive depois de navegação a partir da landing. Nenhum evento dessa execução foi transmitido ao GA4.
- A verificação de SEO cobriu metadados, canonical, Open Graph, JSON-LD, sitemap, robots e `noindex` nas rotas privadas. O axe não encontrou violações nas regras exercitadas na landing e na consulta em claro e escuro. A suíte também verificou layout, navegação, cadastros, timeline e A4 com o adaptador sintético.
- Em `mcostatech-dev`, a leitura do histórico confirmou as migrations 001 a 009. Uma consulta de catálogo em modo somente leitura retornou 12 tabelas públicas com RLS, sete RPCs disponíveis a `anon`, zero permissões de leitura direta a esse papel e o gateway presente. O fluxo real em navegador permanece registrado na [auditoria anterior](#auditoria-final-da-v20). Testes de login, recuperação e operação em produção aguardam origem autorizada.

## Condições comerciais e operação de ordens

| Verificação | Resultado desta rodada |
| --- | --- |
| Instalação e dependências | `npm ci` passou em diretório limpo. O `npm audit` reportou zero vulnerabilidades conhecidas. |
| Código e build | Lint, TypeScript, nove testes de regras e build passaram. A landing permanece pré-renderizada. |
| Chrome 153 com adaptador sintético | Nove resultados passaram. A suíte verificou orçamento discriminado, confirmação e protocolo no portal, datas de entrega e garantia, filtro de pendências, taxa desabilitada sem configuração legal e PDF A4 com termos. O navegador emulou larguras de 320 a 2560 px. |
| axe-core | Nenhuma violação nas regras verificadas em claro e escuro na landing, na entrada do rastreamento, na ordem do cliente e nas configurações administrativas. A verificação a 320 px detectou rolagem horizontal no formulário de configurações. Os botões passaram a quebrar linha quando necessário e a revalidação passou. |
| Migrations em desenvolvimento | O histórico confirmou 001 a 011. A simulação da CLI 3.7.0 mostrou somente a 012 pendente. A primeira tentativa da suíte comercial parou na referência ambígua de descrição da despesa adicional. A fixture foi revertida e a correção ainda depende de autorização para ser aplicada. |
| Operações no banco hospedado | Passou a transação sintética que exclui a emissão de orçamento, em `mcostatech-dev`. Conferiu os limites de RLS e grants de três tabelas privadas, a exigência de sessão da ordem, protocolo idempotente, isolamento, projeção pública, retirada após aviso, prorrogação, guarda aos 10, 15, 16, 20, 30, 60 e 75 dias, suspensão, devolução, prazo e exceção de retenção e registro de descarte. A transação verificou que as fixtures e o gateway de teste foram revertidos. |

Após autorização e aplicação da 012 em desenvolvimento, execute sequencialmente `supabase/tests/refinamento.sql` e `supabase/tests/condicoes_comerciais.sql` pela CLI com a referência explícita `tjbzqqouyacoumukqdzl`. Cada suíte usa dados sintéticos e reverte sua subtransação. A rodada parcial de SQL deixou pendentes a emissão, a confirmação de recebimento, a expiração e a aprovação de uma versão comercial. O navegador desta rodada teve respostas simuladas do Supabase. Ele não valida o Auth real nem a nova emissão contra PostgREST.

As capturas e o PDF sintéticos ficam em `test-results/revisao-comercial/`, ignorado pelo Git. Esta rodada não usou aparelhos físicos, leitores de tela, Preview nem o Supabase de produção.

## Refinamento visual e auditoria de 19/12/2026

| Verificação | Resultado |
| --- | --- |
| Instalação, código e dependências | `npm ci` em pasta limpa, `npm audit` com zero alertas conhecidos, lint, TypeScript, nove testes de regras e build aprovados. `/`, privacidade, sitemap e robots permanecem estáticos. |
| Chrome 153 e Edge 159 | 11 resultados aprovados em cada navegador, com GA4 interceptado e axe-core. A landing passou em 32 larguras de 320 a 2560 px. A suíte verificou âncoras e menu, tema, serviços em uma, duas e quatro colunas, os cinco segmentos que conectam as seis etapas, redução de movimento, ausência de avaliações insuficientes e foco por teclado. A 320 px com texto a 200%, a landing, o login, a recuperação, a entrada do rastreamento e a política de privacidade ficaram sem rolagem horizontal após a correção. |
| Área privada em navegador sintético | Cabeçalhos privados e nonce em cada documento, login e revelação da senha, redirecionamento sem sessão, formulário de recuperação com resposta genérica, vínculo de clientes em ordens e equipamentos, filtro de pendências, paginação preservando status e ordenação, negativa de perfil sem permissão no adaptador, etapas de abertura, aprovação, sessões do portal e PDF A4. O axe verificou landing, rastreamento, ordem, painel, configurações e login em ambos os temas, sem violações nas regras exercitadas. |
| Lighthouse 13.9.0 | Performance, acessibilidade, boas práticas e SEO com 100 em uma medição local da landing. LCP de 0,8 s, CLS 0 e TBT de 30 ms. A medição foi feita sem consentimento de Analytics. |
| SQL em `mcostatech-dev` | Depois de aplicar 012 e 013, `refinamento.sql` e `condicoes_comerciais.sql` passaram com reversão das fixtures. Conferiram recusa a usuário sem perfil e perfil inativo, emissão e decisão de orçamento, sessões de ordens distintas, limitação persistente e expiração. A reexecução separou os documentos fictícios do cliente e do prestador para distinguir a projeção contratual da exposição de dados de verificação. |
| Catálogo e Data API de desenvolvimento | 12 tabelas públicas e nove privadas com RLS, 22 políticas, 56 funções e zero grants diretos indevidos pesquisados. A Data API negou consultas anônimas com `limit=0` nas 12 tabelas (HTTP 401) e rejeitou o schema privado (HTTP 406). |

O Chrome e o Edge usaram respostas HTTP de teste para Auth, banco e Analytics. As duas suítes SQL exercitaram o PostgreSQL hospedado com papéis simulados e dados sintéticos revertidos. Recuperação por e-mail real, MFA, navegadores Firefox e WebKit, leitores de tela, dispositivos físicos, Preview e produção ficaram fora desta rodada. A análise do axe não cobre todos os critérios WCAG. A política privada depende de renderização por requisição e foi conferida no build local.

Capturas e PDF de revisão ficam em `test-results/refinamento-v2/`. O mesmo diretório contém `lighthouse.json`. Os artefatos permanecem fora do Git.
