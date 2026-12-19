# Testes e manutenção

Use Node.js 24 e npm no checkout. O Supabase hospedado `mcostatech-dev` é o único destino de integração. Aponte `.env.local` ignorado pelo Git para esse projeto e use uma conta de desenvolvimento quando o navegador precisar do Auth real.

```sh
npm ci
npm run lint
npm run typecheck
node --test tests/rules.test.mjs
npm run build
npm run test:browser
npm audit
```

| Suíte | Cobertura |
| --- | --- |
| `tests/rules.test.mjs` | Regras de contato, normalização, PIN de oito dígitos, especificações manuais, datas, valores, timeline, eventos e mensagens. |
| `tests/browser.test.mjs` | Build local com adaptador HTTP sintético. Landing, consentimento, responsividade, autenticação simulada, clientes, equipamentos, OS, PIN, isolamento, decisão, solicitação, impressão e a11y. |
| `supabase/tests/refinamento.sql` | Desenvolvimento hospedado. Grants, perfis, transações, PIN, erros de entrada, limites, expiração, redefinição e isolamento. A fixture é revertida. |
| `supabase/tests/condicoes_comerciais.sql` | Desenvolvimento hospedado. Orçamento, solicitações, guarda, garantia, retirada e retenção. A fixture é revertida. |
| `supabase/tests/auditoria_acesso.sql` | Catálogo em leitura. Tabelas, RLS, privilégios por papel e funções. |
| `tests/remote-browser.mjs` | Navegador com Supabase Auth de desenvolvimento. Confere o destino antes de iniciar. Requer autorização para as ordens fictícias persistidas e login do operador de teste. |
| `tests/database.test.mjs`, `tests/portal.test.mjs` | Cobertura histórica das migrations iniciais em PostgreSQL embutido. Mantida para manutenção. `npm test` também inclui essas suítes. |

Nos testes de navegador, use `MCT_BROWSER_PATH` para escolher Chrome ou Edge. Para checar o Analytics sem enviar eventos reais, faça build com `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-MCTFIXTURE` e rode a suíte com `MCT_TEST_GA=1`. Configure `MCT_AXE_SCRIPT` para um `axe.min.js` local autorizado. Use `MCT_BROWSER_ARTIFACTS` abaixo de `test-results/` para as capturas fictícias. O Lighthouse pode rodar no servidor local com a medição desabilitada.

Execute as suítes SQL sequencialmente, com o identificador explícito do projeto de desenvolvimento. Elas simulam perfis e alteram temporariamente o gateway dentro de transações revertidas. Aplique migrations remotas somente após simulação e autorização. O catálogo usa `--read-only`. As fixtures SQL precisam da autorização do destino de desenvolvimento e usam `--yes` quando já autorizado. [Configuração e publicação](PUBLICACAO.md)

## Roteiro de regressão

1. Confira landing, metadados, sitemap, robots, imagem social, menu, links, FAQ, duas preferências de tema, consentimento, revogação e navegação sem JavaScript. Revise o layout de 320 a 2560 px e a ampliação de texto.
2. Teste login, logout, mensagens genéricas, recuperação controlada, recusa a perfil inativo ou ausente e as rotas administrativas sem sessão. Confira que sessões e retornos de Auth ficam fora de logs e analytics.
3. Abra uma OS com cliente e equipamento novos e com registros existentes. Copie o PIN exibido somente na emissão. Confira idempotência, oito dígitos, zeros à esquerda, entrada e colagem no portal, ausência do PIN no WhatsApp ou link e recusa a PIN incorreto ou de outra OS.
4. Teste credenciais antigas sem PIN, sessão curta, lembrar dispositivo por até 24 horas, encerramento, revogação ao redefinir e preservação do link. Verifique limites por origem e ordem e o isolamento em duas sessões. Forneça PIN novo somente por operação autorizada.
5. Confira orçamento com termos, validade pelo recebimento e credencial independente de decisão. Teste aprovação e recusa, cancelamento, garantia, retirada, guarda, backup e PDF A4. Revise a projeção para confirmar que o conteúdo interno não aparece ao cliente.
6. Examine ativos públicos e HTTP do build. Verifique ausência de relatórios, migrações, arquivos de configuração, ambiente ou chaves secretas. Confirme noindex, cache privado, CSP e a ausência da tag do Analytics nas rotas privadas.

## Evidências e retomada

A interface e as condições comerciais foram aprovadas. As mudanças do PIN e da organização ainda passam pelos checkpoints do PR #2. As verificações visual e de acessibilidade usam dados fictícios. Resultados de navegador sintético, SQL hospedado e entrega real de email têm escopos distintos. Firefox, WebKit, leitores de tela e dispositivos físicos dependem de disponibilidade e homologação própria.

- A rodada do PIN passou em lint, TypeScript, build, nove testes de regras e 11 verificações em cada navegador, Chrome e Edge. O axe não apontou violações nas regras exercitadas. O `npm audit` reportou zero vulnerabilidades conhecidas. As verificações de navegador usaram respostas sintéticas e Analytics interceptado.
- No build local, nove caminhos internos devolveram HTTP 404 e os cinco recursos públicos responderam. O Lighthouse local marcou 100 em desempenho, acessibilidade, boas práticas e SEO. A triagem dos arquivos, do histórico e dos artefatos públicos não apontou credenciais privadas nos padrões verificados.
- Antes da 014, o catálogo de produção confirmou zero ordens, um perfil administrativo ativo e 12 tabelas públicas sob RLS. O histórico estava em 001–009 e a simulação mostrou 010–014. Em desenvolvimento, o histórico estava em 001–013 e a simulação mostrou somente 014. A aplicação de migrations exige autorização para o destino.
- O último backup de produção registrado teve verificação de integridade, com ensaio de restauração pendente. A preparação da publicação mantém um novo backup e a conferência da estratégia de recuperação como checkpoints independentes. [Backup e recuperação](BACKUP-E-RECUPERACAO.md)

A documentação anterior de planejamento, progresso e auditorias continua recuperável em Git na revisão `fcbb1d7`. O checkout atual reúne os procedimentos vigentes em arquitetura, publicação, operação, segurança, backup e testes. [Documentação histórica preservada](https://github.com/mcostatech/mcostatech/tree/fcbb1d79ee0eb56d66a608d9468c51dca58d352b/docs)
