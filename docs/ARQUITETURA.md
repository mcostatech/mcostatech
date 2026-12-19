# Arquitetura e regras operacionais

## Limites da aplicação

- A landing page é pré-renderizada e independente do Supabase, da sessão e do GA4.
- O painel usa cookies SSR do Supabase Auth. Cada leitura e mutação valida a identidade e o perfil ativo. O PostgreSQL repete a autorização com RLS ou com verificações dentro das funções privilegiadas.
- O rastreamento verifica via POST o código e seis dígitos do CPF ou WhatsApp da ordem. A prévia e a consulta usam a mesma projeção de dados autorizados. A aprovação no portal exige uma credencial separada, associada à versão do orçamento e aos termos publicados.

## Dados e permissões

| Recurso | Visitante | Usuário sem perfil ativo | Administrador ativo |
| --- | --- | --- | --- |
| Perfis, clientes, equipamentos, ordens e orçamento | Bloqueado | Bloqueado | Leitura e operações autorizadas |
| Aprovações e histórico | Bloqueado | Bloqueado | Leitura e inclusão pelas operações do fluxo |
| Perfil administrativo | Bloqueado | Sem atribuição de privilégios | Provisionamento por operador Supabase |
| Credenciais e limitação de rastreamento | RPCs restritas à sessão da ordem | Bloqueado | Compartilhamento e bloqueio por operação restrita |

As ordens usam identificadores internos e numeração administrativa gerada por sequência. O vínculo equipamento/cliente é validado por chave estrangeira composta. Orçamentos usam centavos inteiros, itens imutáveis por versão e decisão administrativa referenciada à versão exata. Aprovações e transições geram eventos. As tabelas não oferecem exclusão pelas credenciais da aplicação.

O fluxo principal é Recebido → Em diagnóstico → Aguardando aprovação → Orçamento aprovado → Em manutenção → Em testes finais → Pronto para retirada → Entregue. Em manutenção pode aguardar peças. Um orçamento pode ser recusado e uma ordem pode ser cancelada enquanto aberta. A nova versão de um orçamento em andamento retorna a ordem à fila de aprovação. A decisão e a mudança de status ocorrem na mesma transação.

## Rastreamento

O código permanente usa 144 bits aleatórios em hexadecimal. O banco guarda seu hash para busca e uma cópia cifrada com AES-256-GCM para compartilhar o mesmo valor. No link, o código fica no fragmento, retirado pelo navegador antes do POST. A sessão verificada é armazenada como hash, dura 30 minutos ou até 30 dias por escolha do cliente e é vinculada à credencial da ordem. A revogação bloqueia as sessões já emitidas. A chave técnica da aplicação é provisionada como hash no esquema privado. A chave publicável do Supabase continua sujeita a RLS.

A aprovação direta exige sessão de consulta e credencial de decisão também gerada com 144 bits, rotacionável e com validade de 24 horas. A ordem é bloqueada na transação para serializar decisões e revisões. Somente a versão vigente pode receber uma decisão, e os termos aplicáveis são imutáveis. Decisões do portal e decisões registradas pelo administrador têm origens distintas na auditoria.

A limitação é persistida no PostgreSQL. A aplicação calcula um identificador não reversível para a origem da consulta. Em ambiente sem cabeçalho de rede confiável, usa um limite compartilhado. As respostas são privadas, sem cache, e usam a mesma mensagem para códigos inexistentes, expirados e revogados.

## Critérios e decisões abertas

O fluxo operacional requer testes de identidade, acesso negado, integridade dos vínculos, imutabilidade, transições, orçamento, consulta projetada e revogação. Os testes SQL de integração usam apenas o Supabase de desenvolvimento e dados fictícios. Auth, SMTP e PostgREST também devem ser verificados antes da publicação.

O PostgreSQL calcula os prazos comerciais a partir do recebimento do orçamento, da comunicação de retirada ou da devolução efetiva, conforme a operação. As políticas de guarda são versionadas e exigem confirmação prévia na ordem. O portal recebe solicitações autenticadas pela própria sessão da ordem e o painel registra as providências. A configuração, a aprovação da minuta e as decisões de publicação estão descritas em [condições comerciais](CONDICOES-COMERCIAIS.md).
