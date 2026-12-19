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
| `/rastreamento` | Consulta pelo código permanente e PIN de oito dígitos |
| `/rastreamento/acesso` e `/rastreamento/ordem` | Verificação pelo link individual e visualização com sessão restrita |
| `/admin` | Sessão SSR, painel, clientes, equipamentos, ordens, termos e comunicados |
| `src/components`, `src/lib`, `src/styles` | Interface, regras compartilhadas e identidade visual |
| `supabase/migrations` | Modelo PostgreSQL, RLS, credenciais e operações versionadas |
| `tests` | Regras unitárias, PostgreSQL em memória e testes no navegador |

## Operação

Os dados comerciais e as mensagens de WhatsApp estão em `src/lib/contact.ts`. A seção de avaliações abre o Perfil da Empresa. Avaliações autorizadas podem ser cadastradas em `src/components/reviews.tsx`, passando identificação permitida, nota, comentário, referência e data quando disponível.

Em **Ordens → Nova ordem de serviço**, o administrador seleciona ou cadastra cliente e equipamento, registra o recebimento e revisa os dados. A confirmação cria a ordem, o código permanente e o PIN em uma transação. Copie o PIN da confirmação e entregue-o separadamente do link. Na ordem, **Acompanhamento do cliente** oferece o mesmo link e a redefinição do PIN. A prévia e a impressão A4 usam somente os dados autorizados.

O cadastro manual aceita tipo, fabricante, modelo, série, processador, memória RAM, armazenamento, placa de vídeo, sistema operacional e outras especificações. A busca automática de especificações foi cancelada.

O cliente informa o PIN de oito dígitos. A sessão fica restrita à ordem e dura até 30 minutos, ou até 24 horas mediante escolha explícita. Aprovar ou recusar orçamento exige o código temporário separado, além da confirmação da versão e dos termos.

O arquivo `.env.example` lista as variáveis públicas e as credenciais técnicas exclusivas do servidor. O GA4 só é carregado na página inicial após aceite. O domínio canônico é `https://mcostatech.com.br/`.

## Documentação

- [Arquitetura e banco de dados](docs/ARQUITETURA.md)
- [Operação e condições comerciais](docs/OPERACAO.md)
- [Configuração e publicação](docs/PUBLICACAO.md)
- [Segurança e privacidade](docs/SEGURANCA.md)
- [Backup e recuperação](docs/BACKUP-E-RECUPERACAO.md)
- [Testes e manutenção](docs/TESTES.md)
