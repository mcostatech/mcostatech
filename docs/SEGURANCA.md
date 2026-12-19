# Segurança e privacidade

## Controles de acesso

- O painel valida o usuário pelo Supabase Auth e o perfil administrativo ativo no servidor e no banco. O responsável escolheu e-mail e senha sem MFA. Use senhas fortes e exclusivas, restrinja perfis, limite tentativas e mantenha o cadastro público desabilitado. O comprometimento da senha continua sendo um risco residual.
- O link permanente identifica uma ordem, por meio de código aleatório em fragmento. O servidor usa uma chave exclusiva para cifrar a cópia recuperável do código e o banco compara seu digest. A chave de criptografia deve acompanhar a estratégia de recuperação em cofre separado.
- O PIN usa oito algarismos aleatórios independentes. O servidor calcula um verificador HMAC-SHA-256 com um segredo separado e o digest do código permanente. O PIN aparece somente na resposta administrativa de emissão ou redefinição. O banco recebe o verificador por RPC autenticada pelo gateway ou por perfil administrativo e não recebe o PIN em claro. O segredo do PIN fica fora do banco. Preserve PIN e link em canais separados.
- Redefinir o PIN muda a versão da credencial em transação. Sessões de versões anteriores e sessões do método cadastral são rejeitadas. O link e a credencial independente de decisão permanecem válidos conforme suas próprias condições. O banco valida a versão, a revogação e os limites absolutos de 30 minutos ou, com opção explícita, 24 horas.
- A limitação persistente usa origem, credencial e limites globais. As operações concorrentes usam locks no PostgreSQL para serializar a verificação e a substituição do PIN. A decisão de orçamento exige sessão da ordem, termos, versão e credencial própria. A origem só é tomada do cabeçalho gerenciado quando o runtime é reconhecido. Outros ambientes usam um limite compartilhado.
- O painel e o rastreamento usam cookies HttpOnly, Secure no build otimizado, SameSite, `private, no-store`, `no-referrer`, `noindex` e CSP privada por nonce. As Server Actions validam a origem conforme o Next.js. Caches públicos e Analytics ficam fora das rotas privadas. [Segurança do Next.js](https://nextjs.org/docs/app/guides/data-security) · [RLS do Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security) · [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/)

## Inventário e retenção

As hipóteses legais abaixo dependem da finalidade e da validação do responsável. A identificação do controlador, a vigência da política e a retenção dos registros operacionais exigem preenchimento e aprovação. [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)

| Grupo | Finalidade, acesso e retenção |
| --- | --- |
| Contatos e CPF opcional | Atendimento, execução do contrato e identificação quando necessária. Acesso administrativo e canais autorizados. Definir retenção por finalidade e revisar vínculos antes de anonimizar ou excluir. |
| Equipamentos, série, ordens, diagnósticos e orçamentos | Operação, garantia, obrigação e exercício de direitos. O cliente recebe somente a projeção da própria ordem. Preservar versões e evidências nos prazos aplicáveis. |
| Credenciais, sessões e registros técnicos | Controle de acesso e prevenção de abuso. Operação restrita ao servidor, Auth e banco. Aplicar os prazos de sessão e definir limpeza de registros expirados. Não registrar PIN, cookies, tokens ou corpos das requisições em logs. |
| Cookies, configuração e métricas | Sessões necessárias e preferências locais. GA4 opcional na landing após consentimento. Aceite, recusa e revogação são escolhas explícitas. Confirme a retenção no painel do GA4. |
| Arquivos do equipamento | Cópia técnica autorizada sob controle da equipe. Retenção operacional de 30 dias após a entrega, com exceções justificadas e descarte seguro. [Operação](OPERACAO.md#backup-de-arquivos-do-equipamento) |
| Cópias do banco e do Auth | Continuidade e recuperação. Guarda criptografada fora do Git com acesso restrito, prazos próprios e verificação de integridade. [Backup e recuperação](BACKUP-E-RECUPERACAO.md) |

O canal de privacidade é `mcostatech@hotmail.com`. Confirme a identidade por meio proporcional ao pedido e registre o prazo, a resposta e o fundamento de eventual conservação. Em produção, confira região, finalidade, retenção, suporte e subprocessadores do Supabase, hospedagem, Resend, Google e dos canais de contato. Valide os mecanismos de transferência internacional quando pertinentes. [Transferência internacional e ANPD](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024)

## Segredos e incidentes

Conserve a chave publicável sob RLS. Guarde chaves administrativas e técnicas fora de bundles, logs, URLs e Git. Caso uma credencial tenha sido exposta, interrompa a publicação e avalie revogação ou rotação no serviço de origem. Planeje especialmente a recuperação das chaves de rastreamento e PIN. A perda do segredo do PIN exige reemissão dos PINs em ambiente afetado. A perda da chave de código impede recuperar códigos cifrados pelo painel. Faça cópias no cofre antes de alterar segredos.

Em incidente, anote data, escopo, categorias e medidas em local privado. Revogue sessões e bloqueie os acessos afetados. Preserve as evidências e avalie o risco para os titulares. Quando houver risco ou dano relevante, o controlador comunica a ANPD e os titulares em até três dias úteis, ressalvado prazo legal específico. [Canal de incidentes da ANPD](https://www.gov.br/anpd/pt-br/anpd/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis)

A validação de RLS, CSP, Auth e PIN está em [testes](TESTES.md). Os resultados técnicos subsidiam a revisão de privacidade e não certificam conformidade jurídica.
