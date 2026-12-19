# Plano de implementação

A migração para Next.js é a base desta entrega. A branch `feature/migracao-nextjs` contém as mudanças locais da migração, ainda sem commit neste checkout. Preservar os arquivos existentes e a organização do App Router.

| Fase | Trabalho | Verificação |
| --- | --- | --- |
| 0 | Inventário, diagnóstico e baseline | Node 24, lint, typecheck, build e rota estática |
| 1 | Remover formulário, revisar conteúdo e contatos, publicar link do perfil Google na interface | HTML inicial, canais e textos conferidos |
| 2 | Metadata, sitemap, robots, 404, imagem social, acessibilidade, segurança e performance | HTTP local, navegador, cabeçalhos e métricas de laboratório |
| 3 | GA4 condicionado ao consentimento e minuta de privacidade | Aceite, recusa, revogação e eventos sem dados de clientes |
| 4 | Especificação operacional, dados, permissões e critérios | Regras e limites documentados |
| 5 | Migrations e integração Supabase | Constraints, RLS e testes de operações permitidas e negadas |
| 6 | Autenticação SSR e autorização no servidor | Sem sessão, sem perfil ativo e recuperação |
| 7 | Gestão de clientes, equipamentos, ordens, orçamentos e histórico | Fluxos com dados sintéticos e validação de transições |
| 8 | Consulta por código e link, área do cliente, aprovação direta, termos, comunicados e impressão | Sessões por ordem, credenciais separadas, versão vigente, dados autorizados e A4 |
| 9 | Testes e auditoria | Instalação limpa, lint, typecheck, build, browser e banco |
| 10 | Operação e publicação | Configuração externa documentada e critérios para rollback |

A raiz continua pré-renderizada. Sessão, validações operacionais e consultas ficam nas rotas que precisam delas. O Supabase Auth identifica usuários administrativos e o PostgreSQL aplica RLS e regras transacionais. O rastreamento deve ter uma interface de dados separada com projeção explícita de campos públicos.

O telefone de WhatsApp foi confirmado. As avaliações direcionam ao Perfil da Empresa no Google. A referência da área do cliente está descrita na especificação funcional. A validação integrada do Supabase depende do projeto de desenvolvimento e será acompanhada por grupos de etapas, com confirmação do responsável. A Vercel permanece como hospedagem planejada, com avaliação da Cloudflare adiada.

## Escopo cancelado

A busca automática de especificações por marca, modelo, código comercial ou série foi cancelada. A decisão abrange Open Icecat, provedores de fabricantes, catálogos automáticos e preenchimento por IA. O cadastro manual permanece no painel e na nova OS, com exibição autorizada no acompanhamento e no PDF A4.
