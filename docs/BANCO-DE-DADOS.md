# Modelo de dados e permissões

## Migrations comerciais

| Versão | Mudança |
| --- | --- |
| 010 | Cria configuração e versões de política no esquema privado, completa horários ausentes, preserva a versão dos termos e estende o orçamento com pagamento, prazo, despesas e recebimento documentado. |
| 011 | Adiciona registros de retirada e backup de arquivos à OS, solicitações privadas, filtros operacionais e projeções explícitas. O fluxo serializa pedidos e transições relevantes com lock na ordem. |
| 012 | Corrige a referência de despesa adicional na função de emissão comercial. |
| 013 | Habilita RLS nas seis tabelas privadas de credenciais, sessões e limites que já tinham acesso direto revogado. |

Os novos campos são aditivos, com tratamento distinto para orçamentos legados. Clientes e o portal continuam sem leitura direta das tabelas. As RPCs administrativas validam perfil ativo e usam `search_path` fixo. A RPC anônima de solicitação exige sessão da ordem, gateway e limitação de origem. Os registros de auditoria usam as tabelas existentes, complementados pelo protocolo de solicitação.

| Dados | Conteúdo e integridade |
| --- | --- |
| Administradores | Usuário do Supabase Auth, situação ativa e nome operacional. O provisionamento é feito pelo operador do projeto. |
| Clientes e equipamentos | Contato mínimo, vínculo de titularidade, número de série opcional e especificações verificadas. Arquivamento mantém o histórico. |
| Ordens | Número gerado com sequência, vínculo composto com equipamento e cliente, recebimento, status e campos internos e públicos em colunas distintas. |
| Orçamentos e itens | Versão por ordem, quantidade inteira, preço unitário em centavos, desconto e total calculado no banco. |
| Aprovações | Decisão única por orçamento, origem, valor e versão registrados, data, referência e termos. |
| Eventos | Histórico de status, mensagens, operações sensíveis, revisão da apresentação pública e origem da decisão. |
| Credenciais privadas | Hashes de consulta, sessão e decisão, código permanente cifrado, validade, revogação, segredo técnico e contadores persistentes. |
| Termos de serviço | Texto e versão publicados de forma imutável, referenciados pelo orçamento e pela decisão. |
| Comunicados e calendário | Período ativo, prioridade e área de exibição. Expediente e exceções usam São Paulo e exigem preenchimento do responsável. |

As tabelas públicas de negócio com RLS só concedem leitura de acordo com o perfil ativo. Clientes, equipamentos e as configurações autorizadas admitem inserção e edição sob as mesmas políticas. Emissões, decisões, transições, credenciais e termos são operadas por funções transacionais. A consulta anônima utiliza apenas RPCs específicas e a projeção pública da ordem.

O teste PostgreSQL embutido executa as migrations com dados sintéticos. Ele emula os papéis de acesso e a identidade do SQL. Auth, PostgREST, retomada de sessão e envio de e-mail são verificações separadas no ambiente Supabase de desenvolvimento.

## Revisão para o Supabase de desenvolvimento

| Migration | Dependência e efeito |
| --- | --- |
| `202612170001_operacao.sql` | Parte do `auth.users` do Supabase. Prepara `pgcrypto`, tipos, tabelas operacionais, chaves estrangeiras, índices, RLS e grants por papel. |
| `202612170002_fluxo.sql` | Usa o esquema da primeira migration para as transações de ordem, orçamento, decisão, rastreamento e limite de tentativas. |
| `202612170003_limite_autenticacao.sql` | Reutiliza o contador da segunda migration para limitar tentativas antes de chamar o Auth. |
| `202612170004_apresentacao.sql` | Acrescenta campos públicos, termos, comunicados e calendário. Substitui a restrição de canal e preenche a versão, o valor e os termos de aprovações existentes a partir do orçamento vinculado. |
| `202612170005_portal.sql` | Depende dos campos e termos da quarta migration. Cria sessões e credenciais separadas de decisão, troca o rastreamento inicial pelo fluxo atual e restringe a projeção aos dados do cliente. |
| `202612170006_permissoes_internas.sql` | Revoga acesso direto às sequências internas e às funções auxiliares. Mantém `mct_issue_quote` como ponto de emissão do orçamento. |

As tabelas operacionais têm RLS explícita. As permissões de consulta e escrita são concedidas apenas onde a aplicação precisa delas. A tabela abaixo descreve a evolução das RPCs anônimas. Nenhuma tabela operacional tem leitura anônima. O teste em PostgreSQL embutido reproduz o privilégio residual de atualização em sequências que pode existir mesmo com exposição automática desativada. [Grants e RLS no Supabase](https://supabase.com/docs/guides/api/securing-your-api)

As funções privilegiadas administrativas verificam perfil ativo e fixam o `search_path`. O portal valida a credencial técnica e o vínculo à ordem. A decisão verifica também a versão, os termos e a credencial de decisão dentro da transação. A quarta migration altera uma restrição e faz um preenchimento de metadados, sem exclusão de linhas. A sexta migration ajusta permissões sem modificar dados.

## Refinamento da abertura e verificação

| Migration | Efeito |
| --- | --- |
| `202612170007_abertura_ordem.sql` | CPF opcional, dados internos de recebimento, identificador idempotente de abertura e código cifrado. Normalização de contato e RPCs administrativas com perfil ativo. Revoga a abertura antiga e a rotação rotineira para `authenticated`. |
| `202612170008_verificacao_portal.sql` | Verificação de seis dígitos, marcação de sessão verificada, opção de 30 dias, contadores privados e RPCs de retomada e encerramento. Revoga o acesso anônimo à abertura apenas por código. |
| `202612170009_consulta_clientes.sql` | Distingue os campos de pesquisa e cadastro das colunas consultadas em duas RPCs. Preserva dados, permissões e assinaturas. |

O hash e a validade dos códigos legados permanecem no banco. A importação de um código original ainda válido verifica o hash e acrescenta a cópia cifrada antes de eliminar o prazo daquele código. Sessões antigas precisam passar pela nova verificação. Novos clientes e equipamentos permanecem vinculados por chave estrangeira composta na ordem. A condição de recebimento, avarias, acessórios e anotações ficam no painel até que uma versão pública seja registrada.

As especificações manuais usam a coluna `equipment.technical_specs` existente. A aplicação organiza os campos identificados no mesmo texto e conserva as demais linhas. A função de acompanhamento só inclui o conteúdo quando `show_equipment_specs` está ativo. O número de série completo fica no painel. A busca automática foi cancelada e não gerou migration nem tabela de catálogo.

Até a versão 009, as sete RPCs disponíveis a `anon` são `mct_limit_auth`, `mct_public_notices`, `mct_portal_snapshot`, `mct_decide_portal`, `mct_verify_tracking`, `mct_resume_tracking` e `mct_close_tracking`. A 011 acrescenta `mct_submit_portal_request`, restrita à sessão verificada da ordem. As rotas operacionais mantêm RLS e os contadores e credenciais ficam no esquema privado. A implantação deve manter o SQL e a aplicação compatíveis. Se uma revisão precisar ser revertida, preserve o novo controle de acesso e trate a recuperação com migration corretiva sincronizada ao aplicativo.
