# Configuração e publicação

A versão 2.0 está na branch `feature/migracao-nextjs`, com destino `main` pelo PR #2. A aprovação visual e das condições comerciais foi concedida. O PR permanece em rascunho até a conferência final e as autorizações de produção e deploy.

## Ambientes e variáveis

Use Node.js 24, `npm ci` e `npm run build`. Use `mcostatech-dev` em teste local ou Preview protegido e `mcostatech-prod` somente em produção. Em cada projeto Supabase, abra **Connect** para a URL e **Settings → API Keys** para a chave publicável. No ambiente local, configure `.env.local` ignorado pelo Git. O arquivo `.env.example` mostra os nomes e formatos.

| Variável | Configuração |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Use o par da mesma instância do Supabase. A chave publicável continua sujeita a RLS. |
| `MCOSTA_AUTH_ORIGIN` | Origem aprovada do ambiente, sem caminho. Em produção, `https://mcostatech.com.br`. |
| `MCOSTA_GATEWAY_SECRET` | Segredo exclusivo do servidor. Preserve o valor ativo e confira se seu hash corresponde ao estado do banco. |
| `MCOSTA_TRACKING_ENCRYPTION_KEY` | Chave exclusiva do servidor. Preserve a chave que protege os códigos existentes e mantenha uma cópia em cofre. |
| `MCOSTA_TRACKING_PIN_SECRET` | 32 bytes aleatórios em 64 caracteres hexadecimais minúsculos. Use valores independentes em desenvolvimento e produção. Use o mesmo valor nos servidores autorizados de cada ambiente. O PIN exige esse segredo para verificação. |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Fluxo público opcional. O ID de produção informado é `G-M3QCZDHVZZ`. |
| Variáveis do runtime | Na Vercel, habilite as variáveis de sistema. A aplicação usa `VERCEL` para reconhecer o cabeçalho de origem e `VERCEL_ENV` para noindex de Preview e HSTS em produção. |

Para gerar o segredo de PIN, crie no gerenciador de senhas uma entrada exclusiva para cada ambiente e gere 32 bytes aleatórios em hexadecimal, por meio de um gerador criptográfico instalado e autorizado. No Node.js 24, um operador pode encaminhar `randomBytes(32).toString('hex')` diretamente ao recurso privado do gerenciador. Evite histórico de terminal, logs, chat e arquivos públicos. No painel aprovado da hospedagem, abra as variáveis daquele ambiente. Na Vercel, use **Project → Settings → Environment Variables**, nome `MCOSTA_TRACKING_PIN_SECRET`, escopo correspondente e opção **Sensitive**. Confirme apenas que o nome e o escopo estão corretos. O valor do PIN e seu segredo ficam fora do Git e das rotas públicas. Guarde o segredo separadamente da [cópia lógica](BACKUP-E-RECUPERACAO.md).

## Supabase, Auth e SMTP

1. Abra o [painel Supabase](https://supabase.com/dashboard), selecione o projeto pelo nome e confira região, plano e histórico com o identificador daquela instância. Para uma primeira configuração, crie um usuário com e-mail confirmado em **Authentication → Users → Add user** e vincule seu UUID a `public.administrators` ativo por operador autorizado. Preserve o administrador já provisionado.
2. Em **Authentication → URL Configuration**, use a origem HTTPS aprovada e adicione exatamente o caminho `/admin/autenticacao/retorno` a **Redirect URLs**. Para desenvolvimento local, use apenas uma origem previamente aprovada. Em **Authentication → Sign In / Providers**, confira o provedor de e-mail e mantenha cadastro público e login anônimo desabilitados. [URLs do Auth](https://supabase.com/docs/guides/auth/redirect-urls)
3. Em **Authentication → Emails → SMTP Settings**, confira o remetente e o SMTP já configurados. No [painel Resend](https://resend.com/domains), abra o domínio de envio e confirme **Verified**. Compare os registros DNS existentes. Teste a entrega em uma origem autorizada com a conta controlada pelo responsável. Abra a mensagem no mesmo navegador, confira o callback, redefina a senha e valide o login novamente. Teste expiração com um link de teste sem divulgar seu conteúdo. [SMTP do Supabase](https://supabase.com/docs/guides/auth/auth-smtp)
4. Em hospedagem, confira especialmente `MCOSTA_GATEWAY_SECRET`. Compare o hash do segredo daquele servidor com o valor registrado pela operação autorizada, sem expor nenhum dos valores. Preserve as chaves vigentes. Defina a identificação do prestador em **Admin → Configurações → Identificação do prestador**. A vigência, os prazos de retenção por finalidade e a identificação do controlador da política dependem de revisão antes de publicar os documentos. [Proteção de dados](SEGURANCA.md)

## Hospedagem e Preview

A Vercel Hobby é reservada a uso pessoal e não comercial. Mantenha o bloqueio automático até haver um destino comercialmente compatível. Na Vercel, o plano é exibido no seletor do time. Em **Settings → Git** e **Settings → Environments → Production**, confira a ligação do repositório e a branch de produção. Antes de um push de trabalho, confirme o cancelamento do último build da branch e preserve a regra. [Termos de uso da Vercel](https://vercel.com/docs/limits/fair-use-guidelines)

Para Preview autorizado, configure a proteção em **Settings → Deployment Protection**, confira a restrição em janela anônima e vincule apenas variáveis de desenvolvimento ao ambiente. Em **Build and Deployment**, confira o preset Next.js e Node.js 24. Depois de obter uma origem HTTPS estável e protegida, ajuste `MCOSTA_AUTH_ORIGIN` e o callback do Supabase de desenvolvimento. [Proteção de Preview](https://vercel.com/docs/deployment-protection)

O responsável decidiu manter a Vercel, adiar a avaliação do Cloudflare e dispensar planos pagos nesta etapa. A homologação usa Next.js no computador do responsável e `mcostatech-dev` no Supabase. A publicação comercial depende de hospedagem compatível e autorização própria.

## Analytics, Search Console e avaliações

- Em [GA4](https://analytics.google.com/), abra **Administrador → Fluxos de dados → Web**, escolha o fluxo existente e confira o ID, a retenção e a medição otimizada desligada. Confirme em **Tempo real** ou **DebugView** a medição da landing após consentimento, com URL canônica e sem parâmetros da sessão. Teste recusa e revogação. O código manda somente `page_view` e os eventos enumerados em `src/lib/analytics.ts`. [Medição otimizada](https://support.google.com/analytics/answer/9216061)
- Em [Search Console](https://search.google.com/search-console), abra **Configurações → Verificação de propriedade** e confirme a propriedade de domínio existente. Preserve os registros DNS já cadastrados. Depois do deploy aprovado, use **Indexação → Sitemaps** para conferir `https://mcostatech.com.br/sitemap.xml`. Use **Inspeção de URL** para validar canonical e solicitar indexação quando pertinente. Confirme HTTPS, robots.txt e ausência de rotas privadas no sitemap. [Sitemaps](https://support.google.com/webmasters/answer/7451001)
- As avaliações dependem de três depoimentos reais com autorização de republicação e atribuição. O link oficial permanece em Contato. Business Profile exige aprovação do projeto, quota, perfil verificado e OAuth. Places exige faturamento para produção e impõe atribuição e condições de cache. Qualquer integração futura deve preservar a pré-renderização, evitar requisição por visita e respeitar os termos do provedor. [Business Profile](https://developers.google.com/my-business/content/prereqs) · [Política do Places](https://developers.google.com/maps/documentation/places/web-service/policies)

## Checkpoint de liberação e retorno seguro

1. Confirme o commit exato, PR, CI, testes de PIN em `mcostatech-dev` e hospedagem compatível. Registre Auth, SMTP, variáveis, documentos definitivos e comportamento da publicação automática. Apresente a confirmação de backup e estratégia de rollback antes de solicitar autorização de produção.
2. Leia o histórico com `npx supabase@3.7.0 migration list --remote=<REF>` e simule `npx supabase@3.7.0 db push --remote=<REF> --dry-run --skip-vault`. Revise cada arquivo pendente e a contagem agregada de ordens e sessões afetadas. As ordens antigas precisarão receber PIN pelo painel. Faça um [backup aprovado](BACKUP-E-RECUPERACAO.md) e verifique sua integridade antes das migrations remotas autorizadas. As suítes de `supabase/tests/` são exclusivas do desenvolvimento.
3. Confirme a autorização separada do merge e deploy. Após publicação, valide o domínio e os fluxos críticos com uma ordem fictícia autorizada. Use o [roteiro de testes](TESTES.md) e registre a versão publicada.
4. Se uma etapa falhar, suspenda a liberação. Prefira uma versão da aplicação compatível com as RPCs e o PIN do esquema aplicado. A versão anterior à 014 usa as RPCs antigas de abertura e verificação. Planeje manutenção das rotas operacionais ou uma correção incremental se for preciso recuar. Preserve as credenciais, o domínio, o histórico e as informações novas. Restauração sobre produção requer autorização independente e estratégia para os dados recebidos depois do backup.
