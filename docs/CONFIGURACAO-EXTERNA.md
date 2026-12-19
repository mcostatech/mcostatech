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

O responsável forneceu a URL e a chave publicável de produção. A cópia local está em `.env.production.settings`, ignorado pelo Git e lido somente quando indicado explicitamente. O `.env.local` continua apontando para `mcostatech-dev`. Após autorização específica, as migrations 001 a 009 foram aplicadas em `mcostatech-prod`, com validação do histórico, catálogo e acesso anônimo. Consulte as [evidências de produção](PROGRESSO.md#migrations-de-produção) e o [guia de publicação](PUBLICACAO.md).

- **Perfil da Empresa no Google** — No perfil administrado pela MCosta Tech, abra **Ler avaliações** e revise o link de compartilhamento já usado pelo site. O site referencia o perfil em vez de republicar comentários.
- **Supabase de produção** — O esquema, o vínculo administrativo, a desativação do cadastro público e o hash do gateway foram confirmados. O responsável confirmou o cadastro da chave de criptografia dos códigos permanentes em **Production**. A conferência das demais variáveis na hospedagem e o teste de recuperação seguem pendentes. Consulte o [provisionamento de produção](PROGRESSO.md#provisionamento-do-auth-e-do-gateway-em-produção).

Para a etapa comercial, cadastre identificação do prestador somente em **Configurações operacionais** com acesso administrativo. Complete o calendário com feriados e exceções confirmados. Use a [minuta e o procedimento comercial](CONDICOES-COMERCIAIS.md) para revisar termos, política de guarda e privacidade antes de autorizar qualquer ativação. Para dados sintéticos e estados de tela, use o [roteiro de revisão visual](AUDITORIA-VISUAL.md).

## GA4

1. Em **Vercel → projeto MCosta Tech → Settings → Environment Variables**, confira `NEXT_PUBLIC_GA_MEASUREMENT_ID` no ambiente **Production**. Use o ID oficial do fluxo Web informado pelo responsável, disponível na cópia de trabalho local de produção. Salve a variável para uma liberação futura autorizada. [Variáveis da Vercel](https://vercel.com/docs/environment-variables)
2. Em **Google Analytics → Administrador → Fluxos de dados → fluxo Web da MCosta Tech**, desative a **Medição otimizada**. A tag direta desativa a visualização automática no carregamento. Alterações de histórico e outros eventos automáticos dependem também da configuração do fluxo. [Controle de visualizações](https://developers.google.com/analytics/devguides/collection/ga4/views)
3. Em origem autorizada, verifique no **DebugView** um `page_view` depois do aceite, com localização `https://mcostatech.com.br/` sem parâmetros nem fragmento. Confira recusa, revogação e ausência de coleta no painel e no rastreamento. Os eventos de clique enviam somente a página pública, o fluxo de medição e os valores enumerados de seção ou serviço.
4. Para marcar uma ação como evento principal, abra **Administrador → Exibição de dados → Eventos** na propriedade. Marque somente os eventos de contato que deseja acompanhar. Um clique mede interesse ou abertura de canal. A contratação e a conclusão do atendimento são etapas distintas. [Eventos principais no GA4](https://support.google.com/analytics/answer/13128484)

Os eventos explícitos são `page_view`, `click_whatsapp`, `click_email`, `click_instagram`, `click_google_reviews`, `service_interest` e `click_tracking`. A implementação usa a tag direta do GA4.

## Resend e recuperação

- Em **Resend → Domains → mail.mcostatech.com.br**, confira o estado **Verified** e compare `rsend.mail` e `send.mail` com os destinos exatos exibidos pelo Resend. O DNS público já responde com os dois CNAME. Na seção **Configuration** do mesmo domínio, desative **Click Tracking** e **Open Tracking** para mensagens com links de recuperação. [Rastreamento no Resend](https://resend.com/blog/open-and-click-tracking)
- Em **Supabase → mcostatech-prod → Authentication → SMTP Settings**, a CLI conferiu SMTP habilitado, remetente `no-reply@mail.mcostatech.com.br`, nome MCosta Tech, host `smtp.resend.com`, porta `465` e usuário `resend`. A senha é a chave do Resend cadastrada diretamente nesse painel, separada das variáveis do Next.js. [Supabase Auth e SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [SMTP do Resend](https://resend.com/changelog/smtp-service)
- Em origem de produção autorizada, abra `/admin/recuperar` e use o e-mail administrativo controlado pelo responsável. Confirme o recebimento, abra a mensagem no mesmo navegador, redefina a senha e teste login e logout. Confira os registros de entrega no Resend sem registrar o conteúdo da mensagem nem seu link.

## Google Search Console

Em **Search Console → Configurações → Verificação de propriedade**, confira a propriedade de domínio `mcostatech.com.br`. O TXT com prefixo `google-site-verification=` está visível no DNS público. O painel precisa confirmar a propriedade para a conta responsável. Os servidores autoritativos são `ns1.vercel-dns.com` e `ns2.vercel-dns.com`. Caso o painel peça um TXT diferente, o responsável deve comparar o valor exato em **Vercel → Domains → mcostatech.com.br → DNS Records**. [Verificação de propriedade do Google](https://support.google.com/webmasters/answer/9008080)

Após a publicação autorizada, abra **Indexação → Sitemaps**, envie `https://mcostatech.com.br/sitemap.xml` e confira o status. Depois, em **Inspeção de URL**, informe `https://mcostatech.com.br/`, teste a URL publicada e solicite indexação quando apropriado. O sitemap contém só a landing. O Google pode acessar as respostas das rotas privadas para ler `noindex`, e a autenticação continua protegendo o conteúdo. [Sitemaps](https://support.google.com/webmasters/answer/7451001) · [Diretiva noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing)

## Avaliações de clientes no Google

O componente da landing só renderiza a seção com três ou mais avaliações reais autorizadas. Atualmente a lista está vazia e o link do Perfil da Empresa permanece em Contato. A landing pré-renderiza sem requisição externa de avaliações e sem dados estruturados de notas ou contagens.

- **Business Profile.** Confirme que o perfil verificado está ativo há pelo menos 60 dias, que o site consta do perfil e que a conta é proprietária ou gerente. Solicite acesso básico ao projeto no Google Cloud, confira a aprovação e a quota, habilite a API e use OAuth 2.0 com escopo `business.manage` no servidor. A API permite listar avaliações do perfil verificado. A autorização de API e a quota não equivalem a direito de republicação. A política limita conteúdo armazenado a finalidades e períodos específicos, com até 30 dias para o cache permitido. [Pré-requisitos](https://developers.google.com/my-business/content/prereqs) · [Reviews API](https://developers.google.com/my-business/reference/reviews/rest) · [Políticas](https://developers.google.com/my-business/content/policies)
- **Places.** A consulta `Place Details` com o campo `reviews` retorna até cinco avaliações. O SKU Enterprise + Atmosphere exige faturamento para produção, com franquia mensal e cobrança por excedente. Antes de habilitar, verifique preço, atribuições de Google Maps e autores, link para a fonte, termos de exibição e restrições de armazenamento. Guarde a credencial no servidor e defina um limite explícito de consumo aprovado pelo responsável. [Detalhes](https://developers.google.com/maps/documentation/places/web-service/place-details) · [Preços e limites](https://developers.google.com/maps/documentation/places/web-service/usage-and-billing) · [Atribuição](https://developers.google.com/maps/documentation/places/web-service/policies)
- **Alternativa sem integração.** Após autorização verificável dos titulares e respeito aos termos da fonte, reúna pelo menos três avaliações distintas. Confirme nome ou identificação autorizada, nota, texto, data quando disponível e URL legítima. Inclua somente o conteúdo autorizado no componente, com revisão de privacidade, e cuide de revogações. Uma futura fonte automatizada deve ocultar a seção quando indisponível, evitar chamadas por visita e respeitar as permissões de armazenamento da API escolhida.
