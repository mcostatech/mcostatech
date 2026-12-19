# MCosta Tech

Landing page de manutenção e suporte em Sorocaba, painel administrativo de ordens de serviço e acompanhamento para clientes. O projeto usa Next.js 16.5.3, App Router, React, TypeScript, CSS e Node.js 24.

## Executar localmente

```sh
npm ci
npm run dev
```

Abra `http://localhost:3000`. A landing page é estática e funciona sem Supabase e GA4. As áreas operacionais mostram indisponibilidade ou exigem sessão até que o ambiente seja configurado.

```sh
npm run lint
npm run typecheck
node --test tests/rules.test.mjs
npm run build
npm start
```

As verificações acima executam sem banco local. A integração usa somente o Supabase hospedado de desenvolvimento e dados sintéticos. Consulte [testes e evidências](docs/TESTES.md).

## Rotas e arquivos

| Caminho | Finalidade |
| --- | --- |
| `/` | Landing, contatos e avaliações no Google |
| `/privacidade` | Minuta para revisão do responsável |
| `/rastreamento` | Consulta pelo código permanente e seis dígitos de verificação |
| `/rastreamento/acesso` e `/rastreamento/ordem` | Verificação pelo link individual e visualização com sessão restrita |
| `/admin` | Sessão SSR, painel, clientes, equipamentos, ordens, termos e comunicados |
| `src/components`, `src/lib`, `src/styles` | Interface, regras compartilhadas e identidade visual |
| `supabase/migrations` | Modelo PostgreSQL, RLS, credenciais e operações versionadas |
| `tests` | Regras unitárias, PostgreSQL em memória e testes no navegador |

## Operação

Os dados comerciais e as mensagens de WhatsApp estão em `src/lib/contact.ts`. A seção de avaliações abre o Perfil da Empresa. Avaliações autorizadas podem ser cadastradas em `src/components/reviews.tsx`, passando identificação permitida, nota, comentário, referência e data quando disponível.

Em **Ordens → Nova ordem de serviço**, o administrador seleciona ou cadastra cliente e equipamento, registra o recebimento e revisa os dados. A confirmação cria os registros necessários e o código permanente em uma transação. Na ordem, **Acompanhamento do cliente** oferece o mesmo código, o link e o compartilhamento. O diagnóstico e o orçamento são preenchidos durante o atendimento. A prévia e a impressão A4 usam somente os dados autorizados.

O cadastro manual aceita tipo, fabricante, modelo, série, processador, memória RAM, armazenamento, placa de vídeo, sistema operacional e outras especificações. A busca automática de especificações foi cancelada.

O cliente verifica os seis primeiros dígitos do CPF ou os seis últimos do WhatsApp cadastrado. A sessão fica restrita à ordem. Aprovar ou recusar orçamento exige o código temporário separado, além da confirmação da versão e dos termos.

O arquivo `.env.example` lista as variáveis públicas e as credenciais técnicas exclusivas do servidor. O GA4 só é carregado na página inicial após aceite. Ele registra uma visualização por documento e os eventos de interesse e contato descritos no [guia de configuração](docs/CONFIGURACAO-EXTERNA.md#ga4). O domínio canônico é `https://mcostatech.com.br/`. A imagem social está em `public/assets/social-preview.png`.

## Documentação

- [Plano de implementação](docs/PLANO-DE-IMPLEMENTACAO.md) e [progresso](docs/PROGRESSO.md)
- [Especificação da experiência do cliente](docs/ESPECIFICACAO-FUNCIONAL.md) e [arquitetura](docs/ARQUITETURA.md)
- [Banco de dados e permissões](docs/BANCO-DE-DADOS.md) e [segurança](docs/SEGURANCA.md)
- [Auditoria de segurança e LGPD](docs/AUDITORIA-SEGURANCA-LGPD.md)
- [Configuração externa acompanhada](docs/CONFIGURACAO-EXTERNA.md), [auditoria da v2.0](docs/ENTREGA.md#auditoria-final-da-v20) e [preparação para publicação](docs/PUBLICACAO.md)
- [Preview protegido na Vercel](docs/PREVIEW-VERCEL.md)
- [Condições comerciais e operação](docs/CONDICOES-COMERCIAIS.md) e [roteiro de revisão visual](docs/AUDITORIA-VISUAL.md)

A publicação depende de uma hospedagem compatível com o uso comercial. O [checklist de compatibilidade da Cloudflare](docs/DEPLOY.md#compatibilidade-para-uma-eventual-migração) está disponível para avaliação futura.
