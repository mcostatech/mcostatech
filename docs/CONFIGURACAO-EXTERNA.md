# Configuração externa acompanhada

## Grupo 1 — Criar o projeto de desenvolvimento

1. Abra o [painel oficial do Supabase](https://supabase.com/dashboard) e entre com a conta que será responsável pelo projeto. Quando oferecido, habilite autenticação em duas etapas para essa conta.
2. No seletor de organização, escolha **New organization**. Nome sugerido: `MCosta Tech`. Selecione **Free** no resumo do plano. Verifique o plano antes de confirmar.
3. Em **New project**, selecione a organização, informe `mcostatech-dev` em **Project name** e gere uma senha exclusiva para **Database password**. Guarde a senha no gerenciador de senhas.
4. Em **Region**, use **South America (São Paulo)**, código `sa-east-1`, se disponível no plano. A região é escolhida no provisionamento. [Regiões disponíveis](https://supabase.com/docs/guides/platform/regions)
5. Abra o projeto e verifique o nome `mcostatech-dev`, o plano Free e o estado pronto. Confirme apenas esses dados ao Codex para iniciar o Grupo 2.

## Grupo 2 — Configuração de desenvolvimento concluída

O destino confirmado é [mcostatech-dev](https://supabase.com/dashboard/project/tjbzqqouyacoumukqdzl), com URL `https://tjbzqqouyacoumukqdzl.supabase.co`. A URL, a chave publicável e a origem local já estavam no `.env.local`. A URL e a chave estão em **Connect** e a chave também está em **Settings → API Keys**. A aplicação usa a chave publicável com RLS. [Chaves e permissões](https://supabase.com/docs/guides/getting-started/api-keys)

`MCOSTA_GATEWAY_SECRET` foi gerado automaticamente com 32 bytes aleatórios e gravado como 64 caracteres hexadecimais minúsculos no `.env.local` ignorado pelo Git. As demais variáveis foram preservadas. O servidor usa a credencial para chamar as RPCs de rastreamento, decisão e limitação de tentativas. Ele também usa HMAC-SHA-256 para derivar o identificador do contador a partir do IP informado pela Vercel. O banco guarda somente o SHA-256 do **texto hexadecimal em UTF-8**, em uma coluna `bytea` de 32 bytes.

O Supabase de desenvolvimento é hospedado. A CLI faz o gerenciamento remoto, e o Next.js local é opcional para desenvolvimento. O [guia de Preview](PREVIEW-VERCEL.md) tem a matriz de variáveis e a opção de manter a credencial somente na Vercel durante a execução.

O fluxo de abertura e compartilhamento usa `MCOSTA_TRACKING_ENCRYPTION_KEY`, uma chave independente de 32 bytes em hexadecimal. A chave de desenvolvimento foi criada no `.env.local` ignorado. Mantenha uma cópia protegida antes de trocar de computador ou servidor. Na Vercel, configure a variável como **Sensitive** e restrita ao ambiente do mesmo banco. O ambiente de produção deverá ter chave própria. Reinicie o Next.js após configurar a chave.

## Grupo 3 — Migrations de desenvolvimento

1. Confirme no [painel do projeto](https://supabase.com/dashboard/project/tjbzqqouyacoumukqdzl) que o nome é `mcostatech-dev` e o ID é `tjbzqqouyacoumukqdzl`. Quando a CLI precisar de autorização, execute `npx supabase@3.7.0 login` no terminal do VS Code e conclua o fluxo no navegador. Se houver código de verificação, informe-o somente no terminal. Confirme quando o login terminar. [Login da CLI](https://supabase.com/docs/reference/cli/global-flags#supabase-login)
2. Com a sessão autorizada, consulte o histórico e simule a aplicação pela CLI 3.7.0. A opção `--remote` recebe o ID em cada comando, o que dispensa o vínculo persistente e a configuração de uma instância local.

   ```powershell
   npx supabase@3.7.0 migration list --remote=tjbzqqouyacoumukqdzl
   npx supabase@3.7.0 db push --remote=tjbzqqouyacoumukqdzl --dry-run --skip-vault
   ```

   Compare o histórico remoto com as versões locais. Apresente o destino, as migrations pendentes, a ordem, as tabelas, RLS, grants, riscos e o resultado efetivo da simulação. Se houver versões inesperadas, investigue a divergência antes de solicitar autorização. A aplicação é um passo separado e exige aprovação explícita. Use `--skip-vault` também na aplicação. [Comandos da CLI](https://supabase.com/docs/reference/cli/global-flags#supabase-db-push)
3. Após aplicar as migrations autorizadas, releia a credencial no servidor, calcule o hash no formato do Grupo 2 e registre-o em `private.tracking_gateway`. Use `npx supabase@3.7.0 db query --remote=tjbzqqouyacoumukqdzl --file <arquivo-sql-temporario>`. O arquivo temporário fica fora do Git, contém somente o hash e deve ser removido após a execução. Se o acesso pela CLI impedir a escrita, use **SQL Editor → New query** no projeto confirmado e substitua o marcador somente no editor.

   ```sql
   insert into private.tracking_gateway (secret_digest)
   values (decode('<HASH_SHA256_HEXADECIMAL>', 'hex'))
   on conflict (id) do update set secret_digest = excluded.secret_digest;
   ```

4. Confirme o histórico novo, as tabelas operacionais, as políticas, os grants e o comportamento das RPCs no projeto de desenvolvimento. As consultas abaixo ajudam a conferir o catálogo. O resultado de `anon_le_clientes` deve ser `false`.

   ```sql
   select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename;
   select has_table_privilege('anon','public.customers','SELECT') as anon_le_clientes;
   ```

## Grupo 4 — Autenticação e primeiro administrador

O plano atual da Vercel é Hobby. Para a validação de desenvolvimento, a origem temporária autorizada é `http://localhost:3000`. A CLI confirmou a Site URL existente e cadastrou `http://localhost:3000/admin/autenticacao/retorno` no projeto `mcostatech-dev`. O cadastro público foi desabilitado. O acesso anônimo do Auth já estava desabilitado, e o endpoint de configuração confirmou o provedor de e-mail habilitado. O primeiro perfil administrativo de desenvolvimento foi vinculado, com login e recuperação confirmados pelo responsável.

1. Em **Authentication → Sign In / Providers**, habilite e-mail para os usuários do painel. Em **Authentication → General Configuration**, desabilite **Allow new users to sign up** e **Allow anonymous sign-ins**. Mantenha os limites de autenticação do provedor. [Configuração do Supabase Auth](https://supabase.com/docs/guides/auth/general-configuration)
2. Em **Authentication → URL Configuration**, use como **Site URL** a origem real do ambiente usado no teste. Em **Redirect URLs**, adicione a mesma origem com `/admin/autenticacao/retorno`. Em Preview, use a URL HTTPS da branch indicada pela Vercel e configure a mesma origem em `MCOSTA_AUTH_ORIGIN`. Adicione o callback de `http://localhost:3000` somente se também for necessário testar o Next.js local. [URLs de redirecionamento](https://supabase.com/docs/guides/auth/redirect-urls)
3. Em **Authentication → Users → Add user → Create new user**, crie o usuário de teste com uma caixa de e-mail controlada pela equipe, marque a confirmação de e-mail e guarde a senha forte no gerenciador. Informe somente o UUID da linha para que a CLI confira o usuário confirmado e vincule o perfil. Se for preciso fazer o vínculo pelo painel, execute a inserção abaixo em **SQL Editor** com o UUID do Supabase Auth e um nome de operação.

   ```sql
   insert into public.administrators (id, name, active)
   values ('<UUID_DO_USUARIO_DEV>', 'Administrador de desenvolvimento', true);
   ```

4. Em `/admin/login`, teste entrada, painel e saída. Em outras sessões, teste um usuário sintético sem linha em `administrators` e outro inativo. Inicie a recuperação e abra o link no mesmo navegador e na mesma origem. Com o SMTP padrão do Supabase, use uma caixa de teste controlada pela equipe e elegível para receber e-mails do projeto. Registre também a rotação de códigos e as decisões sobre orçamentos sintéticos. [Limites do SMTP padrão](https://supabase.com/docs/guides/auth/auth-smtp)

## Configurações posteriores

A busca automática de especificações foi cancelada. O cadastro manual funciona com a configuração do Supabase já descrita.

O responsável forneceu a URL e a chave publicável de produção. A cópia local está em `.env.production.settings`, ignorado pelo Git e lido somente quando indicado explicitamente. O `.env.local` continua apontando para `mcostatech-dev`. A configuração na Vercel, o histórico de migrations e a configuração de Auth do Supabase de produção aguardam verificação autorizada. Consulte [PUBLICACAO.md](PUBLICACAO.md).

- **GA4** — Em **Administrador → Fluxos de dados**, escolha ou crie o fluxo Web da landing e copie o ID `G-…` para `NEXT_PUBLIC_GA_MEASUREMENT_ID`. Desative a medição aprimorada no fluxo para evitar coleta automática de URLs, cliques de saída e formulários. Em **DebugView**, valide apenas os eventos enumerados no código, após consentimento, com parâmetros de seção e serviço. [Configuração de privacidade da tag](https://developers.google.com/tag-platform/security/guides/privacy)
- **Search Console e Registro.br** — Após publicação autorizada, adicione/verifique a propriedade de domínio. Se necessário, copie o TXT fornecido pelo Google para o painel de DNS do Registro.br com autorização específica e preserve os demais registros. Em **Sitemaps**, envie `https://mcostatech.com.br/sitemap.xml`. Em **Inspeção de URL**, verifique a raiz. [Envio de sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- **Perfil da Empresa no Google** — No perfil administrado pela MCosta Tech, abra **Ler avaliações** e revise o link de compartilhamento já usado pelo site. O site referencia o perfil em vez de republicar comentários.
- **Supabase de produção** — Será provisionado em um procedimento separado após a validação de desenvolvimento. Use projeto, chave técnica, usuário, URLs e backup separados. Confirme o alvo antes de qualquer migration.
