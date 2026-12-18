# Preparação para publicação

A hospedagem planejada permanece na Vercel, com Registro.br para o domínio e GitHub como origem. A avaliação de Cloudflare foi adiada. A Vercel reserva Hobby para uso pessoal e não comercial. Confirme um plano adequado ao uso da MCosta Tech antes de publicar. [Regras de uso da Vercel](https://vercel.com/docs/limits/fair-use-guidelines)

O procedimento para um [Preview protegido](PREVIEW-VERCEL.md) usa apenas o Supabase de desenvolvimento e inclui as variáveis por branch e a origem do Auth.

O roteiro definitivo da v2.0, incluindo liberação, variáveis, migrations e recuperação, está em [PUBLICACAO.md](PUBLICACAO.md).

## Checklist de produção

1. Aprovar a minuta de privacidade, o texto dos termos comerciais e o calendário. Cadastrar somente dados operacionais confirmados.
2. Validar a execução completa em Supabase de desenvolvimento. Configurar o Supabase de produção em procedimento acompanhado, com migrações revisadas, usuário administrativo, autenticação e canal de recuperação.
3. Confirmar condições de backup e restauração conforme plano contratado. Testar a restauração com dados sintéticos em instância de teste separada. Manter backups fora do Git e restringir acesso.
4. Na Vercel, conferir **Settings → Build and Deployment**: Framework Preset Next.js, Node.js 24, raiz do repositório, build `npm run build`. Em **Environment Variables**, separar Preview/Production, associar cada ambiente ao projeto Supabase correspondente e configurar origem de autenticação e GA4 de forma independente.
5. Em **Domains**, conferir domínio existente e HTTPS. Alterações de DNS requerem autorização específica. Validar `/`, robots, sitemap, OG, políticas de cache, acessos administrativos, login, logout, recuperação, emissão de ordem, aprovação, revogação e impressão.
6. Publicar após aprovação. Acompanhar erros e conversões sem registrar dados de clientes, tokens, corpos de consulta ou parâmetros de decisões.

## Recuperação e rollback

Selecione na Vercel o deployment anterior conhecido e confirme a promoção somente após autorização. Revise a compatibilidade do esquema com a versão anterior da aplicação. Use migrations corretivas versionadas quando houver alterações de banco. Restaure backup primeiro em ambiente isolado e confira os dados antes de decidir sobre recuperação de produção. A reversão da aplicação não desfaz registros de ordens e aprovações.

No Supabase, consulte **Database → Backups** ou as opções equivalentes disponíveis no plano. Registre frequência, retenção, proteção de acesso, resultado do teste de restauração e procedimento de recuperação.
