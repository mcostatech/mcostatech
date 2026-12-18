# Publicação da MCosta Tech v2.0

O repositório de revisão é `mcostatech/mcostatech`. A branch `feature/migracao-nextjs` é origem do PR rascunho, com `main` como destino. O domínio canônico é `https://mcostatech.com.br/`, e o ambiente de teste integrado usa apenas o Supabase `mcostatech-dev`. O ambiente de produção precisa de autorização própria. A Vercel Hobby é reservada a uso pessoal e não comercial. [Regras de uso da Vercel](https://vercel.com/docs/limits/fair-use-guidelines)

## Antes de liberar

- Confirme um plano de hospedagem compatível com uso comercial, confirme o branch de produção e controle deploys automáticos antes de push, abertura de PR e merge. [Integração Git e deploy automático](https://vercel.com/docs/project-configuration/git-configuration)
- Aprove o texto da política de privacidade e as condições operacionais. Informe responsável pela empresa e canal de privacidade, eventual cobrança de diagnóstico, validade de orçamento, garantia, pagamentos, cancelamento, retirada, retenção de dados, backup de equipamentos, expediente, feriados e recessos.
- Valide a proteção proporcional ao conteúdo que será exibido. Os seis dígitos e o link dão acesso à ordem, com limitação de tentativas. Um terceiro que conheça ambos ainda pode consultar a projeção autorizada. Para diagnósticos ou anexos sensíveis, decida sobre um PIN independente antes de publicar esse conteúdo. A aprovação do orçamento usa sua própria credencial.
- Confirme o resultado da integração real, SMTP, tempos de sessão e estratégia de restauração. Verifique os checks do PR, a lista de migrations e a ausência de segredos nos commits.

## Variáveis de ambiente

| Variável | Finalidade e obrigatoriedade | Origem e ambiente | Sensibilidade e configuração |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Necessária para painel e portal | **Connect** no Supabase correspondente | Pública, configure por ambiente |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Necessária para chamadas ao Supabase sob RLS | **Settings → API Keys**, chave publicável do mesmo projeto | Pública, configure por ambiente |
| `MCOSTA_AUTH_ORIGIN` | Necessária para direcionar corretamente a recuperação de acesso | Origem HTTPS real de produção ou Preview protegido. Em desenvolvimento local, a origem autorizada | Pública, configure por ambiente |
| `MCOSTA_GATEWAY_SECRET` | Necessária para a autenticação técnica das RPCs | 32 bytes aleatórios em 64 caracteres hexadecimais minúsculos | Secreta, configure somente no servidor e registre o hash no banco correspondente |
| `MCOSTA_TRACKING_ENCRYPTION_KEY` | Necessária para abrir novas ordens e recuperar códigos permanentes | 32 bytes aleatórios independentes, no mesmo formato. Mantenha em cofre | Secreta, configure como **Sensitive** por ambiente |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Medição opcional após consentimento na landing | ID do fluxo web GA4 da empresa | Pública, configure após validação do fluxo e desative a medição otimizada |
| `VERCEL`, `VERCEL_ENV` | Origem confiável para rate limiting e cabeçalhos por ambiente | Configuradas pelo runtime da Vercel | Automáticas, habilite variáveis de sistema |
| `NODE_ENV` | Define o comportamento do runtime, inclusive cookies `Secure` no build otimizado | Next.js | Automática |

A landing é pré-renderizada e independe dessas credenciais. Separe projetos, chaves, callbacks e fluxos de medição. A chave de criptografia deve acompanhar o plano de recuperação junto ao backup do banco. [Variáveis de ambiente da Vercel](https://vercel.com/docs/environment-variables)

A cópia de trabalho `.env.production.settings` contém a URL e a chave publicável de produção, a origem de Auth, o ID oficial de GA4 e o segredo do gateway. O arquivo é ignorado pelo Git, tem acesso restrito no Windows e fica fora do carregamento automático do Next.js. Os testes locais continuam usando desenvolvimento.

Na Vercel, confira em **MCosta Tech → Settings → Environment Variables → Production** o estado de cada variável.

| Variável | Estado em Production |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Par confirmado para `mcostatech-prod`. Cadastro na Vercel informado como parcial pelo responsável e ainda sujeito a conferência nesse painel. |
| `MCOSTA_AUTH_ORIGIN` | Origem esperada `https://mcostatech.com.br`. Configuração de Auth do Supabase conferida. Variável preparada localmente e sujeita a conferência na Vercel. |
| `MCOSTA_GATEWAY_SECRET` | Gerado, guardado localmente e com hash verificado no Supabase. Falta confirmar cadastro como **Sensitive** na Vercel. |
| `MCOSTA_TRACKING_ENCRYPTION_KEY` | Cadastro na Vercel confirmado pelo responsável. O formato, a separação da chave de desenvolvimento e a cópia em cofre dependem de confirmação do responsável, sem compartilhar o valor. Preserve a chave existente. |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | ID oficial preparado localmente. Cadastre no fluxo correspondente à produção e valide após autorização, conforme [configuração do GA4](CONFIGURACAO-EXTERNA.md#ga4). |

Salve as variáveis para a próxima publicação autorizada. Cada alteração só se aplica a novos deployments. [Variáveis de ambiente da Vercel](https://vercel.com/docs/environment-variables)

## Supabase de produção

As migrations 001 a 009 estão aplicadas e conferidas em `mcostatech-prod`. O usuário de Auth indicado está vinculado a um perfil ativo, o cadastro público está desabilitado e o hash do gateway está registrado. O segredo correspondente está na cópia de trabalho local com permissões restritas. Cadastre `MCOSTA_GATEWAY_SECRET` em **Settings → Environment Variables → Production**, como **Sensitive**, e guarde uma cópia em cofre. A configuração de SMTP está presente. A entrega do e-mail de recuperação precisa ser testada em origem autorizada. As etapas abaixo também servem para a preparação de um novo destino. Consulte [as evidências de provisionamento](PROGRESSO.md#provisionamento-do-auth-e-do-gateway-em-produção).

1. Com autorização, confirme o projeto separado indicado pelo responsável e revise cotas, região, recuperação e plano. Aponte a Supabase CLI explicitamente para o ID de produção e compare nome, referência e histórico.
2. Compare as migrations 001 a 009 com o destino. Simule `npx supabase@3.7.0 db push --remote=<ID_PRODUCAO> --dry-run --skip-vault`, revise a saída e aguarde autorização antes de aplicar. Os arquivos em `supabase/tests/` se destinam ao desenvolvimento e ficam fora da aplicação. [Referência da Supabase CLI](https://supabase.com/docs/reference/cli/introduction)
3. Ao preparar um projeto novo, gere as duas credenciais técnicas independentemente com um gerador criptográfico em ambiente controlado. Reutilize a credencial daquele ambiente quando já existir e preserve a chave de rastreamento usada por ordens existentes. Guarde os valores no cofre e transfira-os diretamente para as variáveis protegidas. Calcule o SHA-256 do texto UTF-8 de `MCOSTA_GATEWAY_SECRET` para cadastrar no banco de destino.

   ```sh
   node --input-type=module -e "import { createHash } from 'node:crypto'; const s = process.env.MCOSTA_GATEWAY_SECRET; if (!/^[a-f0-9]{64}$/.test(s ?? '')) process.exit(1); console.log(createHash('sha256').update(s, 'utf8').digest('hex'));"
   ```

   ```sql
   insert into private.tracking_gateway (secret_digest)
   values (decode('<HASH_SHA256_HEX>', 'hex'))
   on conflict (id) do nothing;
   ```

   Se houver um hash diferente, interrompa o provisionamento e investigue a qual ambiente pertence antes de solicitar uma rotação.

4. Em **Authentication → URL Configuration**, configure a origem HTTPS real e autorize exatamente `/admin/autenticacao/retorno` nessa origem. Desative cadastro público e login anônimo. Configure SMTP para o remetente da empresa, verifique a entrega e teste recuperação no mesmo navegador, com uma conta controlada. [URLs de retorno](https://supabase.com/docs/guides/auth/redirect-urls) · [SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
5. Crie o primeiro usuário de Auth com e-mail verificado e senha única. Dentro do projeto correto, vincule o UUID em `public.administrators`. No ambiente final, valide autenticação, perfil ativo e logout. [Configuração externa do projeto](CONFIGURACAO-EXTERNA.md)
6. Defina a frequência da cópia e siga o procedimento de [backup no plano Free](#backup-no-plano-free) em ambiente autorizado.

## Backup no plano Free

1. Defina periodicidade, retenção e responsáveis pela cópia. A Supabase orienta projetos Free a manter exportações lógicas externas. Confirme a referência e a versão do PostgreSQL em **Supabase → projeto → Connect**. Use um computador ou ambiente de manutenção confiável com os utilitários de exportação disponíveis. O banco e a aplicação continuam hospedados. [Backups do Supabase](https://supabase.com/docs/guides/platform/backups)
2. Em diretório privado e criptografado fora do checkout, exporte separadamente os papéis personalizados com `supabase db dump --remote=<REF> --role-only -f roles.sql`, o esquema operacional com `--schema public,private -f schema.sql` e os registros com `--schema public,private --data-only --use-copy -f dados.sql`. Confirme a referência antes de cada exportação. Use o procedimento de conexão autenticada da CLI ou o Session pooler oficial quando a conexão direta estiver indisponível. Não inclua senhas na linha de comando ou no histórico. [Backup lógico com a CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
3. Guarde o commit com as migrations e exporte o histórico de `supabase_migrations` conforme a documentação do Supabase. Planeje a recuperação do Auth separadamente. A exportação limitada a `public,private` exclui os registros de Auth. Use o procedimento suportado para migrar `auth` e conferir usuários, identidades e UUIDs vinculados a `public.administrators`. Se a recuperação usar usuários recriados, planeje o vínculo e a redefinição de acesso. Mantenha dados do Auth, hashes e sessões sob acesso restrito. [Histórico de migrations](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) · [Migração de usuários do Auth](https://supabase.com/kb/troubleshooting/migrating-auth-users-between-projects)
4. Registre data, projeto, versão, arquivos, contagens e hashes SHA-256 da cópia. Armazene a chave de rastreamento e o segredo do gateway em cofre separado. Registre em local protegido os parâmetros necessários para reconfigurar Auth, origem, SMTP, hospedagem e permissões. Mantenha uma segunda cópia criptografada e restrita, fora do GitHub.
5. Simule a restauração em projeto isolado e autorizado, inicialmente com dados sintéticos. Use o procedimento oficial de restauração e confirme a referência do destino antes de qualquer escrita. Compare hashes e contagens, confira integridade, chaves estrangeiras, vínculos do Auth, RLS, grants e histórico de migrations. Teste login e recuperação de um código cifrado com a chave correspondente. Um projeto restaurado deve usar credenciais próprias para Auth e hospedagem. A promoção do ambiente recuperado exige autorização específica.

## Preview, merge e verificação

1. Quando o plano e a publicação forem aprovados, configure o [Preview protegido](PREVIEW-VERCEL.md) no ambiente apropriado com credenciais de desenvolvimento. Confira Node.js 24, build por `npm run build` e apenas as variáveis daquele ambiente.
2. Mantenha o PR em rascunho enquanto houver pendências. Após nova autorização, revise o diff e os checks, confirme o controle de deploy e execute o merge no GitHub conforme as regras de proteção da branch. Inicie a liberação apenas no ambiente aprovado.
3. Verifique o HTTPS e o domínio existente. Teste landing, canonical, sitemap, imagem social, 404, noindex e cache de rotas privadas. Teste login, logout, recuperação e proteção de perfis.
4. Confira abertura, consulta e decisão de orçamento com dados de homologação autorizados. Use o [roteiro integrado](TESTES.md). Verifique impressão e o comportamento do GA4 na landing. Mantenha a medição otimizada desativada e confira ausência de coleta em rotas privadas. Após a liberação, execute o [roteiro do Search Console](CONFIGURACAO-EXTERNA.md#google-search-console).

## Recuperação e rollback

Registre a versão atual da aplicação, o ID de deployment, as migrations, a origem de Auth e as variáveis de ambiente antes de liberar. Se a aplicação falhar, selecione um deployment anterior compatível com o esquema e aguarde autorização antes da promoção. Preserve as migrations e os dados. Para incompatibilidade de banco, prefira uma migration corretiva e preserve os controles de autorização. Antes de restaurar um backup, confirme perda de dados possível, valide a restauração em ambiente isolado e obtenha autorização específica.
