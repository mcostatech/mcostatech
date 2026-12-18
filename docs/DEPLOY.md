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

## Compatibilidade para uma eventual migração

Antes de escolher Cloudflare Workers, compare os adaptadores disponíveis, suas versões e os limites do plano para uso comercial. A documentação do OpenNext lista App Router, Server Actions e Middleware. O suporte a Middleware no runtime Node.js tem uma restrição específica. O projeto usa `src/proxy.ts`, que renova a sessão administrativa, e esse caminho precisa de um teste próprio no runtime alvo. [OpenNext na Cloudflare](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/) · [Alternativas para Next.js na Cloudflare](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)

| Área | O que validar em ambiente isolado |
| --- | --- |
| App Router e Server Actions | Pré-renderização da landing, metadados, operações do painel, submissões POST, origem permitida, redirecionamentos e propagação de cookies. |
| Proxy, Auth e cookies | Execução de `proxy.ts`, renovação SSR de sessão, callback na origem HTTPS, logout e atributos HttpOnly, SameSite e Secure. |
| Criptografia | Compatibilidade de `node:crypto`, buffers, SHA-256, HMAC e AES-256-GCM no runtime escolhido. Teste a leitura de código cifrado com a mesma chave do ambiente de teste. |
| IP e limitação | O código atual confia no cabeçalho da Vercel apenas no runtime correspondente. A integração futura deve autenticar o percurso do cabeçalho de IP da Cloudflare, preservar a limitação no banco e testar a origem compartilhada de emergência. |
| Variáveis e cache | Separe build e runtime, dados públicos e segredos, e Preview e Production. Confira `no-store` e `noindex` em painel e rastreamento, inclusive sob as regras do CDN. |

Compare o comportamento no runtime hospedado ou em ambiente local de emulação autorizado antes de considerar DNS, migração ou publicação. [Compatibilidade com Node.js](https://developers.cloudflare.com/workers/runtime-apis/nodejs/) · [Cabeçalhos da Cloudflare](https://developers.cloudflare.com/fundamentals/reference/http-headers/)
