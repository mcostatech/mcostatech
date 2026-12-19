<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Convenções da MCosta Tech

- Use Node.js 24, npm, App Router, TypeScript e os tokens CSS existentes.
- Mantenha `/` pré-renderizada, independente de autenticação, Supabase ou Analytics.
- Use componentes de servidor por padrão. Restrinja verificações privadas e segredos ao servidor.
- Valide o perfil administrativo em cada operação e mantenha RLS e grants no banco.
- Crie migrations novas para mudanças de banco. Use dados sintéticos nos testes.
- Use o Supabase e a Vercel como infraestrutura hospedada. Execute integrações de banco somente no `mcostatech-dev` (`tjbzqqouyacoumukqdzl`). Preserve as suítes existentes. Evite executar as suítes com banco local, instalar PostgreSQL, configurar Supabase local, executar `supabase start` ou iniciar Docker.
- Execute `npm run lint`, `npm run typecheck`, `node --test tests/rules.test.mjs` e `npm run build` para verificações locais sem banco. Consulte `docs/TESTES.md` para a validação integrada.
- Confirme o destino, consulte o histórico e simule as migrations pela Supabase CLI antes de solicitar autorização para aplicá-las. Mantenha `MCOSTA_GATEWAY_SECRET` no servidor e registre somente o hash no banco. Use variáveis separadas para Preview e produção.
- Valide o PIN de oito dígitos no servidor. Preserve a sessão restrita à ordem e a credencial separada de decisão. Mantenha `MCOSTA_TRACKING_PIN_SECRET` e `MCOSTA_TRACKING_ENCRYPTION_KEY` no servidor. Redefinir o PIN revoga as sessões da OS e preserva o link.
- Mantenha as especificações técnicas no cadastro manual, com os dados já gravados e o controle de exibição na OS. A busca automática foi cancelada, incluindo catálogos automáticos, APIs de fabricantes, Open Icecat e preenchimento por IA.
- Mantenha o Preview protegido e use sua origem HTTPS real para o Supabase Auth. Restrinja as variáveis de desenvolvimento ao Preview da branch de trabalho.
- Consulte `docs/TESTES.md` e atualize as evidências ao terminar uma etapa.
- Confirme configurações externas por etapa. Commit, push, merge e publicação exigem autorização específica.
