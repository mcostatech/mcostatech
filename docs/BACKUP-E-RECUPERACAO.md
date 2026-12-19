# Backup e recuperação do Supabase

Este procedimento se aplica ao `mcostatech-prod`. O `mcostatech-dev` continua reservado aos testes de desenvolvimento. Confirme o nome e a referência do projeto no painel ou em `supabase projects list` antes de cada operação. A Supabase recomenda exportações lógicas externas para projetos Free. [Backups do Supabase](https://supabase.com/docs/guides/platform/backups)

## Rotina de backup

1. Combine uma janela semanal e faça uma cópia adicional antes de alterações de esquema ou de uma liberação. No início, mantenha quatro cópias semanais e uma segunda cópia criptografada em local privado independente. Ajuste a frequência se perder até uma semana de ordens passar a ser inaceitável.
2. Use uma pasta datada, aprovada pelo responsável, fora do repositório e com criptografia em repouso. Restrinja o acesso ao responsável e a contas administrativas necessárias. No caso do EFS do Windows, preserve separadamente o certificado e a chave privada para recuperar a cópia em outro computador. Use `cipher /x` na conta do responsável e guarde o PFX protegido e sua senha em locais apropriados. [Recuperação do EFS](https://learn.microsoft.com/pt-br/windows-server/administration/windows-commands/cipher)
3. Em uma máquina de manutenção autorizada, use a conexão direta do projeto ou o **Session pooler** quando a rede exigir IPv4. Use TLS com `sslmode=verify-full` e a CA oficial da Supabase. Mantenha a credencial de conexão em memória ou no mecanismo de autenticação aprovado. [Conexão com PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres)
4. Exporte `public`, `private`, `auth` e `supabase_migrations`. Um único `pg_dump` em formato customizado reúne a estrutura, os registros e o histórico em uma leitura consistente. Ele inclui funções, gatilhos, sequências, índices, constraints, RLS e grants dos esquemas selecionados. Use o cliente da mesma versão principal de PostgreSQL e preserve os proprietários e grants no arquivo. [Manual do pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html)

   ```sh
   pg_dump --no-password --format=custom --strict-names --lock-wait-timeout=15s \
     --schema=public --schema=private --schema=auth --schema=supabase_migrations \
     --file=/caminho-protegido/mcostatech-prod.dump
   ```

   A Supabase CLI 3.7.0 também oferece `db dump --remote=<REF>` e as opções `--schema`, `--data-only`, `--use-copy` e `--role-only`. O modo padrão envolve um contêiner e trata esquemas gerenciados de forma especial. No fluxo com a CLI, use a separação oficial de esquema, registros, papéis personalizados e histórico de migrations e confira a cobertura do Auth. O `--dry-run` pode exibir parâmetros de conexão. Proteja sua saída. Quando usar o login temporário da CLI diretamente com o cliente PostgreSQL, selecione o mesmo papel de sessão indicado pela CLI para a exportação. [Backup lógico com a Supabase CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) · [Referência da CLI](https://supabase.com/docs/reference/cli/introduction#supabase-db-dump)
5. Confira a lista do arquivo com `pg_restore --list`. Para verificar a leitura integral no Windows, use `pg_restore --file=NUL mcostatech-prod.dump`. O comando decodifica o conteúdo e descarta o SQL, sem conexão a um banco. Calcule `Get-FileHash -Algorithm SHA256 -LiteralPath mcostatech-prod.dump` no PowerShell. Registre o SHA-256, tamanho, horário UTC, versões das ferramentas, commit, esquemas, migrations e contagens sem dados pessoais em um manifesto privado. Recalcule o hash depois de copiar ou transportar o arquivo. [Manual do pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html)
6. Guarde o manifesto e a cópia pelo prazo combinado. Mantenha a chave EFS ou do arquivo criptografado, as credenciais de infraestrutura e a chave de rastreamento em cofre separado. O GitHub guarda o código e as migrations, enquanto os arquivos com registros ficam nos destinos privados aprovados.

## O que precisa acompanhar a cópia

| Item | Como recuperar |
| --- | --- |
| Esquema operacional e histórico | Preserve as migrations que constam no histórico do destino, o commit correspondente, a tabela `supabase_migrations.schema_migrations` e o inventário de extensões. Confira `pgcrypto` no esquema `extensions`. |
| Permissões e papéis | O arquivo contém grants para os papéis usados pelos objetos. No destino, prepare os papéis gerenciados do Supabase e revise os grants padrão. Para papéis personalizados existentes, use a exportação específica da CLI e revise as atribuições antes de restaurar. |
| Auth e administração | Preserve usuários, identidades e UUIDs de `auth.users` para manter o vínculo com `public.administrators`. Em um novo Supabase, siga o procedimento oficial para os dados do Auth compatíveis com a versão do destino. Planeje nova autenticação e a revogação de sessões antigas. [Migração de usuários do Auth](https://supabase.com/kb/troubleshooting/migrating-auth-users-between-projects) |
| Chaves e configuração | Preserve no cofre `MCOSTA_TRACKING_ENCRYPTION_KEY`, `MCOSTA_GATEWAY_SECRET` e `MCOSTA_TRACKING_PIN_SECRET` do ambiente. O arquivo guarda códigos cifrados e verificadores, que dependem dos segredos correspondentes. |
| Infraestrutura | Preserve a lista de variáveis de hospedagem, referências dos projetos, origem de Auth, URLs de retorno, política de cadastro, limites e parâmetros SMTP. Configure chaves de API, SMTP e credenciais do destino pelos painéis apropriados. Objetos do Storage e segredos do Vault exigem procedimentos próprios quando usados. [Publicação](PUBLICACAO.md) |

As cópias de arquivos de equipamentos seguem o [procedimento de atendimento](OPERACAO.md#backup-de-arquivos-do-equipamento). O prazo de 30 dias após a entrega aplica-se a esses arquivos.

## Teste de recuperação

| Opção gratuita | O que comprova |
| --- | --- |
| Leitura do arquivo com `pg_restore` e SHA-256 | A estrutura do arquivo e os fluxos de dados podem ser lidos sem iniciar um banco. O teste não executa o SQL. |
| PostgreSQL portátil temporário | Em janela autorizada, crie um cluster vazio em pasta protegida, ouvindo apenas no loopback. Prepare os papéis esperados e `pgcrypto`, restaure a cópia nesse cluster e confira contagens, vínculos, constraints, índices, RPCs, grants e RLS. Desligue o cluster ao concluir. Isso valida as camadas do PostgreSQL exercitadas. |
| PostgreSQL efêmero com dados sintéticos | Uma máquina de teste ou runner padrão gratuito pode conferir o roteiro de restauração com dados sintéticos. O backup de produção fica fora do CI e de serviços públicos. [Uso do GitHub Actions](https://docs.github.com/en/actions/concepts/billing-and-usage) |
| Supabase hospedado separado | O plano Free permite dois projetos ativos e a conta já usa os dois. Quando houver um destino isolado autorizado, verifique também login, recuperação por e-mail, callbacks, operação do painel, consulta de OS e recuperação de um código cifrado. [Limites do Supabase Free](https://supabase.com/docs/guides/platform/billing-on-supabase) |

Para um ensaio futuro, confira o host, o banco e a pasta de dados antes de executar o restore. Use um alvo vazio e exija sucesso integral da transação. Compare os registros com o manifesto, confira se a FK do administrador aponta para o usuário esperado e teste os grants com papéis separados. Uma instância PostgreSQL local não executa os serviços gerenciados de Auth, SMTP, PostgREST ou Next.js. Reserve a promoção ou a recuperação em produção para uma autorização própria.
