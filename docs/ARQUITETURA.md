# Arquitetura da MCosta Tech

Aplicação Next.js 16 com App Router, TypeScript, React e CSS. Use Node.js 24 e npm. Componentes de servidor são o padrão. Interações de tema, formulários e captura do fragmento usam componentes cliente. A fonte Space Grotesk é servida localmente.

| Área | Responsabilidade |
| --- | --- |
| `src/app` | Rotas, Server Actions, metadados e respostas do App Router. |
| `src/components` | Layout institucional, elementos compartilhados, painel e portal. |
| `src/lib` e `src/types` | Regras de domínio, validação e tipos das tabelas e RPCs. Clientes Supabase e credenciais ficam em `src/lib/supabase`. |
| `src/styles` | Tokens, temas, responsividade e impressão A4. |
| `public/assets` | Logotipos, favicon e imagem social destinados ao público. |
| `supabase/migrations` | Esquema versionado, funções, concessões, RLS, sessões e evolução dos dados. |
| `tests`, `supabase/tests` e `.github/workflows` | Regras, regressões no navegador, validação SQL hospedada e CI. |

## Rotas e fluxos

- `/` é pré-renderizada e funciona sem Supabase ou Analytics. O mapa do site inclui apenas a landing. `/privacidade` contém a minuta até a liberação do documento definitivo.
- `/admin` e subrotas exigem sessão do Supabase Auth e perfil ativo. `/admin/login`, `/admin/recuperar`, `/admin/redefinir-senha` e `/admin/autenticacao/retorno` compõem o acesso administrativo. O proxy renova cookies e aplica CSP em rotas privadas. As ações e o banco validam as permissões internamente.
- `/rastreamento` oferece consulta manual. `/rastreamento/acesso` lê o código do fragmento e o retira da barra antes do POST. `/rastreamento/ordem` usa a sessão restrita à ordem e a projeção de campos autorizados. A prévia administrativa reaproveita a projeção. As credenciais e anotações internas ficam fora da impressão A4.
- O fluxo de atendimento vai de recebimento, diagnóstico, orçamento e aprovação até manutenção, testes, retirada e entrega. Recusa, cancelamento e espera por peças são caminhos registrados. O orçamento usa itens e centavos inteiros, referências imutáveis de versão e termos, validade a partir de recebimento documentado e decisões auditadas. [Procedimentos operacionais](OPERACAO.md)

## Dados e migrations

Clientes e equipamentos se relacionam pelo proprietário, com chave estrangeira composta na ordem para validar esse vínculo. Somente administradores ativos leem dados operacionais por RLS. Os termos publicados e as decisões preservam a versão aplicável. Eventos, solicitações e estados de retirada ficam vinculados à ordem. O backup de arquivos do equipamento registra apenas metadados operacionais.

| Versões | Evolução |
| --- | --- |
| 001–006 | Identidade administrativa, tabelas de operação, fluxo de ordem e orçamento, calendário, credenciais de consulta e decisão, grants restritos. |
| 007–009 | Abertura idempotente, preservação de códigos permanentes, busca de clientes e primeira verificação com sessão restrita. |
| 010–012 | Configuração comercial, recebimento do orçamento, guarda, retirada, solicitações, garantia, inventário de backup dos arquivos e correção da emissão. |
| 013 | RLS nas tabelas privadas que já tinham grants diretos revogados. |
| 014 | Abertura transacional com PIN, verificador vinculado à credencial, expiração de 30 minutos ou 24 horas, revogação por versão e desativação da verificação cadastral. |

Emissão, decisão e operações sensíveis passam por RPCs com permissões explícitas. O código permanente usa digest para consulta e cópia cifrada para compartilhar o mesmo link. O PIN só possui verificador vinculado. A rotação do PIN troca a versão usada por todas as sessões da ordem. A decisão do orçamento usa credencial própria e versão exata. [Segurança e privacidade](SEGURANCA.md)

Mantenha migrations já aplicadas e crie versões incrementais. Teste integração em desenvolvimento, com dados fictícios. Preserve os assets referenciados por CSS, SEO, favicon, fonte e metadados. [Guia de testes](TESTES.md)
