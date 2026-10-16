# Status do Projeto — Rotina Mágica

**Atualização:** 16 de outubro de 2026

## Atualização adicional — 16/10/2026

- Login agora rejeita senha vazia, não textual ou acima de 256 caracteres antes de executar a verificação criptográfica, reduzindo trabalho de scrypt provocado por entradas excessivas. `verifySecret` aplica o mesmo limite defensivo quando chamado fora da rota de login.
- Adicionado teste de regressão para rejeitar uma senha de 257 caracteres no verificador. Testes, lint e build continuam pendentes no HEAD atual; nenhuma validação foi presumida.

## Estado geral

- Repositório principal de destino: `kovacsruan-stack/rotina-magica`.
- Trabalho atual isolado na branch `feature/regional-pricing-language`; PR #2 está aberta em rascunho e não foi mesclada: https://github.com/kovacsruan-stack/rotina-magica/pull/2.
- Existe histórico de CI bem-sucedida em um commit anterior, mas ele não valida o HEAD atual. A CI foi alterada para disparo manual (`workflow_dispatch`) para evitar consumo automático de minutos enquanto não há orçamento disponível. Não presumir que commits recentes passaram por testes, lint ou build.
- Mesmo após uma CI verde, o produto não deve ser considerado homologado como SaaS nem pronto para produção sem os testes de integração, persistência gerenciada, isolamento entre famílias e critérios de liberação abaixo.

## Internacionalização

- Adicionado seletor de idioma Português (Brasil) / English na página inicial, painel dos responsáveis e experiência infantil.
- Preferência salva no `localStorage` do navegador e reutilizada ao navegar entre as áreas.
- Atualizado `document.documentElement.lang` para `pt-BR` ou `en`, apoiando acessibilidade e ferramentas do navegador.
- Traduções iniciais cobrem navegação, ações comuns, estados e mensagens da experiência infantil, autenticação, segurança e painel familiar. A tradução ainda não é integral: textos secundários, mensagens dinâmicas e conteúdos criados pelo usuário podem permanecer no idioma original.

## Alterações e proteções presentes na branch

- Recuperados `server/store.ts` e `src/domain/audit_security.test.ts`.
- Removida a sessão de demonstração automática; demonstração compartilhada exige configuração explícita e ambiente development.
- Novas instalações começam vazias por padrão; JSON ilegível ou com estrutura inesperada interrompe a inicialização em vez de apagar dados.
- Migração de PIN legado para hash scrypt; PIN ausente exige redefinição autenticada e não recebe PIN padrão conhecido.
- Rate limiting em login, cadastro e solicitação de recuperação de senha.
- Recuperação por e-mail via Resend com timeout; sem configuração, o endpoint informa indisponibilidade. Token visível só pode ser habilitado em development com flag específica.
- Stripe: Checkout Sessions em modo subscription implementado no endpoint real, com cliente Stripe associado à família, preços mensais/anuais via variáveis de ambiente, URLs configuráveis, idempotency keys e webhook com verificação criptográfica de assinatura. O runtime rejeita intencionalmente chaves `sk_live_` nesta fase de homologação. Em `3fc2c73`, a captura do corpo bruto foi limitada à rota de webhook (reduzindo retenção de payloads JSON de outros endpoints) e o checkout passou a falhar fechado quando o segredo de webhook não está configurado, evitando iniciar uma assinatura que não possa sincronizar o plano. Essa alteração ainda aguarda validação executável de CI e sandbox.
- Webhook Stripe: tratamento de eventos de assinatura (`customer.subscription.*`) e faturas (`invoice.paid`/`invoice.payment_failed`), atualização do plano da família e deduplicação persistida por ID de evento (limitada a 5.000 IDs no store JSON local). A idempotência em produção deve migrar para armazenamento transacional gerenciado.
- Cabeçalhos de segurança, CSP/HSTS em produção e JSON 404 para endpoints de API inexistentes.
- Novos IDs de famílias, perfis, missões, conclusões, transações, recompensas e resgates usam UUID completo, reduzindo drasticamente o risco de colisões em comparação com IDs derivados de apenas 8 caracteres.
- Validação estrita de datas de nascimento no cadastro/edição de perfis infantis: exige calendário real no formato `AAAA-MM-DD` e rejeita datas futuras. Cobertura de unidade para anos bissextos, dias impossíveis, formatos inválidos e entradas que não são strings. Durante esta revisão, corrigido também o escape da expressão regular no validador de datas para que reconheça dígitos corretamente; a CI do commit de correção ainda precisa confirmar os testes.
- Validação de datas do domínio no fuso `America/Sao_Paulo`.
- Workflow CI cobre auditoria de dependências, testes de domínio/segurança, TypeScript e build, mas está configurado apenas para execução manual (`workflow_dispatch`) enquanto não há orçamento disponível para Actions. Nenhuma execução nova deve ser presumida a partir de commits ou atualizações da PR.
- `verifySecret` compara o tamanho real em bytes UTF-8 no caminho de compatibilidade com segredos legados antes de chamar `timingSafeEqual`, evitando exceção quando duas strings têm o mesmo número de caracteres, mas comprimentos em bytes diferentes. Foi adicionado teste de regressão para esse caso.
- `sanitizeText` normaliza limites de tamanho inválidos e negativos para impedir comportamento inesperado ao limitar entradas; foram adicionados testes para limite negativo e `NaN`.
- `calculateChildStarBalance` ignora valores de transação não finitos (`NaN`/`Infinity`) para que dados numéricos corrompidos não contaminem o saldo; foi adicionado teste de regressão. Isso é uma defesa de domínio e não substitui validação de integridade na persistência.
- Validação centralizada e conservadora de e-mail aplicada ao cadastro, login e recuperação de senha, com testes para espaços, `@` duplicado, domínio sem ponto, rótulos inválidos, limites de comprimento e formatos comuns. A confirmação de posse do endereço ainda depende de verificação por e-mail.

## Evidência de validação

- Em `feature/regional-pricing-language`, o workflow de CI está configurado somente para disparo manual (`workflow_dispatch`) para evitar consumo automático de GitHub Actions. O workflow contém `npm ci`, auditoria de dependências, testes, TypeScript e build, mas esses comandos não foram executados nesta rodada.

- A internacionalização foi alterada diretamente na branch de trabalho; a CI precisa terminar no commit candidato mais recente antes de considerar a compilação verificada.
- A verificação de hashes scrypt rejeita salt/chave derivada fora do formato canônico antes de executar o KDF e captura erros de parsing; há testes para hash excessivamente longo, caracteres inválidos, chave derivada truncada e comparação UTF-8 legada. A CI dos commits recentes ainda precisa confirmar todos os testes.

- Há um registro histórico de CI bem-sucedida no commit `d0bb609d07b9ee94aec3f75f46fe24a5ff4c7a9f`; ele não valida o HEAD atual da branch de trabalho nem as alterações posteriores. O HEAD atual segue sem validação executável confirmada.
- Isso comprova apenas a suíte e os comandos definidos no workflow atual. Não comprova funcionamento visual em navegador, entrega de e-mail real, isolamento de tenant em runtime, recuperação de backup ou cobrança.

## Bloqueios críticos para produção

1. **Persistência:** `server/store.ts` grava JSON local em `data/rotina-magica-db.json`. Não é banco compartilhado gerenciado e não é adequado a múltiplas instâncias.
2. **Isolamento:** regras e testes de domínio existem, mas faltam evidências de testes de integração de todos os endpoints com duas famílias reais e tentativas de acesso cruzado.
3. **Dependências:** há um `package-lock.json` na branch e a CI usa `npm ci`; é necessário confirmar que o lockfile está sincronizado com `package.json` em uma execução limpa.
4. **Cobrança:** checkout e webhook foram implementados para homologação, mas ainda não estão validados por CI nem com eventos reais do Stripe em sandbox. É necessário configurar `sk_test_`, `whsec_`, dois Price IDs de teste e URLs, validar o ciclo completo e migrar idempotência/persistência para banco transacional antes de produção.
5. **E-mail:** validar Resend, domínio verificado, entregabilidade, expiração e uso único em ambiente real.
6. **Operação:** ainda falta prova de backup/restauração, monitoramento, alertas, rollback, política de retenção e resposta a incidentes.
7. **Mobile/acessibilidade:** ainda faltam testes visuais e funcionais reais nos breakpoints e dispositivos definidos no roadmap.
8. **LGPD infantil:** revisar consentimento, minimização, retenção, exportação e exclusão de dados com evidência operacional.

## Próxima sequência técnica

1. Com orçamento de Actions disponível, executar manualmente a CI no commit candidato e registrar os resultados; confirmar que o lockfile está sincronizado com `package.json`.
2. Substituir o JSON store por PostgreSQL gerenciado com migrações e transações; manter exportação/backup e plano de migração de dados.
3. Adicionar testes de API com duas famílias, sessões expiradas, autorização por recurso, resgate de recompensas concorrente e repetição de requisições.
4. Configurar catálogo/Prices no Stripe Sandbox, credenciais de teste e endpoint de webhook; validar checkout, renovação, falha de pagamento, cancelamento e eventos duplicados.
5. Fazer QA mobile/acessibilidade, backup/restauração e ensaio de rollback.

## Regra de liberação

**Não mesclar a PR #1 nem liberar para famílias reais** até os bloqueios críticos serem resolvidos, a CI do commit candidato estar verde e a revisão manual ser concluída.


## Stripe — homologação pendente (16/10/2026)

- Conta Stripe listada pelo plugin: `linktr.ee`, contexto `acct_1UR8d5JKSqr8gbEa`, modo de testes.
- O plugin retornou `link_id must identify an eligible linked account` ao tentar executar o planejador e a busca de operações; nenhuma chamada de escrita Stripe foi concluída e nenhum produto/preço foi criado na conta.
- Código atualizado na branch de trabalho para usar Checkout Sessions + Billing, sem Connect, pois o Rotina Mágica vende sua própria assinatura SaaS e não distribui pagamentos a terceiros.
- O endpoint não simula pagamentos. Se faltarem credenciais ou IDs de preços de teste, retorna indisponibilidade com a lista de configuração ausente. Chaves `sk_live_` são bloqueadas.
- A sessão de checkout agora é criada com Stripe SDK e o webhook valida assinatura sobre o corpo bruto, deduplica IDs de evento e sincroniza status/plano quando encontra a família. Isso ainda não foi validado com eventos reais no sandbox.
- Commits desta rodada: `e0a9d33` implementa Checkout Sessions/webhook; `fba8ca4` corrige o narrowing do tipo de cliente excluído do Stripe.
- A CI do HEAD `4540d28e68c9559ccf8652d7f9dc8c51beaa7f56` falhou (run #38894274737); o download dos logs retornou 404/`BlobNotFound`, impedindo identificar a etapa exata. A branch continua não pronta para produção.



## Revisão adicional — 16/10/2026

- Ampliada a cobertura de testes de billing para URLs de retorno com origem parecida, portas inesperadas, fragmentos, credenciais embutidas, esquemas inseguros e entradas inválidas de idempotência.
- Endurecidos os validadores de redirecionamento do Checkout e Customer Portal: além de exigir HTTPS e host Stripe exato, rejeitam portas não padrão. Foram adicionados testes de regressão para portas 444/8443 e para a porta HTTPS padrão 443.
- Esta alteração foi registrada na branch de trabalho; não há evidência de execução dos testes, lint ou build após estes commits. Não considerar a nova cobertura aprovada até executar os comandos locais e obter uma CI oficial válida.

## Atualização técnica — 16/10/2026 (validação local)

- HEAD de código validado: `c4b2ee2f913dada4f08b6f492f1a9c7735d825e3`.
- Corrigida uma expressão regular malformada na normalização de `APP_URL`, que impedia a análise TypeScript do servidor.
- Corrigido `src/domain/security.ts`: havia um trecho de verificação de segredo legado truncado e um bloco duplicado de utilitários, causando erros de sintaxe e declarações duplicadas. A verificação scrypt moderna, o hash legado com salt fixo e a compatibilidade legada em texto puro agora têm caminhos distintos e comparação de bytes em tempo constante.
- Stripe: o corpo bruto é retido apenas para `/api/billing/webhook`; checkout não inicia quando falta `STRIPE_WEBHOOK_SECRET`; URLs de retorno são validadas contra a origem configurada e HTTPS em produção; redirecionamento do frontend aceita apenas `https://checkout.stripe.com`; eventos antigos são filtrados por timestamp para reduzir regressões de estado.
- Adicionado `package-lock.json` e CI atualizado para `npm ci`. O script de testes inclui os testes de billing.
- Validação executada no ambiente de trabalho com Node.js 25.9.0 e dependências instaladas por `npm ci --no-audit --no-fund`: `npm test` passou com 35/35 testes; `npm run lint` passou; `npm run build` passou. O build emite apenas o aviso conhecido de uso de `__dirname` na configuração Vite.
- GitHub Actions permanece bloqueado: a tentativa de rerun #38896229735 terminou em falha com `runner_id: 0` e `steps: []`; não foi possível executar os comandos no runner do GitHub. A validação local não substitui a CI oficial.
- Nenhuma chave Stripe live foi habilitada. Checkout/webhook real em sandbox, persistência PostgreSQL/Supabase, testes de integração da API, isolamento completo entre famílias, Resend real, backup/restauração e homologação LGPD/UX continuam pendentes.


## Pricing regional — atualização desta branch

- O resolvedor de Price IDs escolhe o preço no servidor a partir do país fornecido por cabeçalhos reconhecidos do provedor e do ciclo mensal/anual; IDs enviados pelo cliente não devem definir o preço.
- O Brasil aceita IDs explícitos `STRIPE_PRICE_BR_*` e mantém compatibilidade com os nomes legados. Europa usa `STRIPE_PRICE_EUR_*`; EUA/Canadá usam `STRIPE_PRICE_USD_*`.
- Foram ampliados os testes unitários para precedência dos IDs brasileiros explícitos, rejeição de IDs malformados, isolamento entre moedas e cabeçalhos de país inválidos.
- Criado `docs/PRODUCTION_RELEASE_CHECKLIST.md` com as etapas de sandbox Stripe, regionalização, dados, privacidade, observabilidade e liberação.
- Os commits recentes ainda precisam de execução verificável de testes, TypeScript e build. Não há evidência nesta atualização de checkout/webhook end-to-end ou de produtos/Prices criados no Stripe. Não habilitar cobrança real.



## Atualização da branch regional (16/10/2026)
- Branch de trabalho: `feature/regional-pricing-language`; PR #2 continua aberta em rascunho.
- Checkout regional: mapeamento server-side para BRL/EUR/USD e seleção do Price ID pelo país recebido de cabeçalhos reconhecidos de hospedagem. IDs regionais EUR/USD devem ser configurados em modo de teste; Brasil preserva compatibilidade com os IDs legados.
- Corrigido o fallback de geolocalização: sem cabeçalho confiável, a API não afirma um país e a interface mantém o idioma do navegador, mas mostra o preço padrão BRL para não divergir do checkout server-side.
- Segurança adicional: removido o uso de `X-Country-Code` genérico como fonte de país, pois o cliente pode falsificá-lo; validação de Price ID agora exige o formato `price_[A-Za-z0-9]+`.
- CI foi ajustada para executar em push e PR da branch de trabalho. A execução #38902717965 falhou antes de iniciar etapas (`runner_id: 0`, `steps: []`), semelhante ao problema operacional anterior; nenhum resultado de testes, lint ou build foi produzido por essa execução.
- Não foi realizada homologação de checkout/webhook Stripe em sandbox e nenhum Price ID foi criado na conta Stripe nesta rodada.

- A tentativa de reexecução da CI #38903085926 também falhou antes das etapas (tentativa 2, sem runner e sem steps); não foi possível obter evidência executável para os commits atuais.

- Continuação (16/10/2026): fixtures dos testes regionais corrigidas para usar formato Stripe realista (`price_` seguido apenas de caracteres alfanuméricos), compatível com a validação estrita do resolver. Também foi ajustado o parser para tentar o cabeçalho Cloudflare confiável caso o cabeçalho Vercel exista, mas seja inválido.
- A CI ainda falha antes de executar qualquer etapa: a execução #38903400756 terminou com `runner_id: 0` e `steps: []`. O resultado não representa falha de teste do código; é necessário resolver a disponibilidade/configuração do runner para validar testes, lint e build.

- Corrigido também o indicador global de configuração Stripe: agora reconhece Price IDs regionais (BR/EUR/USD), em vez de exigir exclusivamente os dois IDs legados brasileiros. Checkout segue validando separadamente o Price ID da região e do ciclo solicitados.


- Continuação após aplicar o Prompt Mestre (16/10/2026): o parser de geolocalização agora percorre todos os valores de cabeçalhos confiáveis duplicados, não apenas o primeiro; foi acrescentado teste para `['XX', 'US']` retornando `US`. Alterações commitadas na branch: `7f09748` (código) e `7d46b7a` (teste). **Não executado:** testes, lint, build e CI continuam sem validação desta alteração; o runner do GitHub permanece o bloqueio conhecido.

- Continuação adicional (16/10/2026): ampliada a regressão do parser de geolocalização para listas com valores inválidos antes de um país válido, fallback do cabeçalho Vercel para Cloudflare e normalização de espaços/minúsculas. Commit: `7e781a5`. A execução dos testes ainda depende de CI/ambiente de execução disponível.


## Stripe Sandbox — catálogo criado (16/10/2026)

- Produto de teste criado: `Rotina Mágica` (`prod_VS5ClonrYxn5nM`).
- Foram criados e confirmados 6 preços recorrentes no modo de teste. Todos retornaram `active: true` e `livemode: false`:
  - BR mensal R$ 14,90: `price_1URB2aJKSqr8gbEa2RCsv6Ky`
  - BR anual R$ 119,90: `price_1URB2fJKSqr8gbEajTU6HwKe`
  - EUR mensal € 4,99: `price_1URB2lJKSqr8gbEacEhD7L36`
  - EUR anual € 39,99: `price_1URB2rJKSqr8gbEa19XC9dPh`
  - USD mensal US$ 4,99: `price_1URB2wJKSqr8gbEazLvfFLjz`
  - USD anual US$ 39,99: `price_1URB32JKSqr8gbEaCWclddUO`
- IDs criados apenas em modo de teste; nenhuma cobrança live foi habilitada.
- Próximo passo: configurar os seis IDs como variáveis de ambiente no ambiente de homologação, juntamente com `STRIPE_SECRET_KEY=sk_test_...` e o segredo do webhook `whsec_...`; validar checkout/webhook ponta a ponta.
- Não foi possível executar testes automatizados nem CI nesta operação; a criação dos objetos Stripe foi confirmada pela resposta da API.


## Stripe Live — catálogo criado sob autorização explícita (16/10/2026)

- Após pedido explícito do responsável, criado o produto live `Rotina Mágica`: `prod_VS5FtibqdnWQzB`.
- Criados e confirmados seis preços recorrentes live, todos `active: true` e `livemode: true`:
  - BR mensal R$ 14,90: `price_1URB5SJKSqr8gbEaaFNn6Pgn`
  - BR anual R$ 119,90: `price_1URB5XJKSqr8gbEa7xFqT2mM`
  - EUR mensal € 4,99: `price_1URB5dJKSqr8gbEaeszdU74N`
  - EUR anual € 39,99: `price_1URB5iJKSqr8gbEaYUi6VZ3R`
  - USD mensal US$ 4,99: `price_1URB5oJKSqr8gbEaZPKpWwOy`
  - USD anual US$ 39,99: `price_1URB5uJKSqr8gbEar5RVMOhG`
- **Atenção:** são preços ativos em produção e poderão ser cobrados caso sejam conectados a um checkout live. Isso não significa que o checkout live esteja habilitado: o código atual bloqueia chaves `sk_live_` e ainda exige homologação completa antes de liberar cobrança real.
- Não foram criadas nem armazenadas chaves secretas. A integração de checkout/webhook, configuração segura das variáveis de ambiente e testes de ponta a ponta continuam pendentes.


## Continuação de trabalho — catálogo Stripe e documentação (16/10/2026)

- Confirmado que o catálogo de teste existe com um produto e seis preços recorrentes ativos (BRL/EUR/USD), todos em modo de teste.
- Confirmado que, após autorização explícita, o catálogo live separado também foi criado com um produto e seis preços recorrentes ativos. A criação dos preços não habilita checkout live nem representa uma cobrança.
- Criado `docs/STRIPE_ENVIRONMENT_MATRIX.md` com os IDs dos dois ambientes, mapeamento para variáveis, configuração esperada de webhook, práticas para manter segredos fora do Git e checklist de release.
- Atualizado `ROADMAP.md` para distinguir catálogo criado de homologação pendente e registrar que suporte live ainda exige implementação/revisão separada.
- Atualizado `README.md` para apontar para a matriz e não descrever os preços regionais como apenas propostas.
- **Validação de código nesta rodada:** não foram executados `npm test`, `npm run lint`, `npm run build` ou uma execução CI por meio destas alterações de documentação. Não declarar esses comandos como aprovados neste commit.
- **Ainda bloqueado para produção:** runtime aceita apenas chaves Stripe de teste; variáveis/segredos de homologação ainda precisam ser configurados fora do Git; checkout e webhook ponta a ponta não foram homologados; store continua em JSON local; faltam testes de integração/autorização entre famílias, persistência compartilhada, recuperação real por e-mail, backup/restauração, observabilidade, revisão LGPD e QA mobile/acessibilidade.
- Manter a PR em rascunho e não mesclar enquanto a CI não executar de fato no commit candidato e os bloqueios críticos não forem resolvidos.


## Continuação — critérios de release alinhados (16/10/2026)

- Atualizado `docs/PRODUCTION_RELEASE_CHECKLIST.md`: registra que os catálogos Stripe de teste e live já existem, mas deixa como pendentes a verificação independente dos valores e a homologação real em sandbox. A criação do catálogo live não autoriza habilitar checkout live.
- A CI foi ampliada para executar `npm audit --audit-level=high` antes dos testes. É uma alteração do workflow, não evidência de que a auditoria passou: a execução precisa ser verificada no commit candidato.
- Nenhum segredo foi adicionado ao repositório. O exemplo de ambiente continua usando chaves e valores vazios para evitar credenciais fictícias que pareçam reais.
- Nenhum teste, lint ou build foi executado diretamente nesta rodada. A CI conhecida segue sem resultado confiável de etapas; manter a PR em rascunho.

## Atualização de acompanhamento — 16/10/2026

- Commits desta rodada: `e571b6b` (testes de billing), `d14ad2b` (validação de portas Stripe) e `36c2535` (testes de regressão para portas), seguidos pela atualização desta documentação.
- O commit atual não possui status checks reportados pelo GitHub; isso não equivale a CI aprovada. A PR #2 permanece aberta, em rascunho e sem merge.
- Os testes foram escritos, mas não foram executados por um runner disponível nesta sessão. Próximo passo verificável: resolver a execução do GitHub Actions ou executar `npm ci && npm test && npm run lint && npm run build` em ambiente local limpo e anexar os resultados.
- Não alterar o bloqueio de chaves live nem habilitar cobrança real nesta etapa.

## Revisão de associação do webhook Stripe — 16/10/2026

- O webhook agora resolve a família por uma função de domínio testável: se o evento assinado contém ID de cliente Stripe, ele precisa corresponder ao cliente persistido; se também houver `metadata.familyId`, os dois identificadores devem apontar para a mesma família.
- Isso evita aplicar eventos a uma família diferente quando os metadados e o ID do cliente discordam. Foi incluído teste de unidade para correspondência, conflito e identificadores ausentes.
- Ainda não há execução confirmada de testes/TypeScript/build para estes commits; tratar como alteração implementada, porém pendente de validação automatizada e sandbox.

## Checkout Stripe — redução de efeitos colaterais — 16/10/2026

- A validação de `APP_URL`, URL de sucesso e URL de cancelamento agora ocorre antes de qualquer chamada à API Stripe para criar ou consultar cliente. Uma configuração de URL inválida deixa de criar um cliente remoto desnecessariamente.
- Se a consulta de um cliente Stripe já associado falhar por erro de API/rede, o checkout agora falha com resposta controlada em vez de tratar qualquer falha como cliente inexistente e tentar criar outro. Isso reduz risco de clientes duplicados/orfãos durante falhas transitórias.
- Alteração estática registrada; como não há créditos de Actions disponíveis, não foi executada CI nem validação de runtime para este commit. A homologação sandbox continua pendente.

## Idempotência do Checkout Stripe — 16/10/2026

- Removido o parâmetro adicional `integration_identifier` aleatório da criação de Checkout Session. Ele variava entre tentativas mesmo quando a chave de idempotência era a mesma, podendo fazer uma repetição legítima enviar parâmetros diferentes para a mesma chave.
- O Checkout agora envia somente parâmetros documentados no objeto da sessão e mantém a chave de idempotência estável para a mesma família, ciclo e chave de requisição.
- Revisão estática feita no trecho alterado; execução de testes, tipagem e sandbox continua pendente por indisponibilidade de créditos do Actions e ausência de execução local nesta sessão.

## Banco de dados gerenciado — próxima frente — 16/10/2026

- Criado `docs/POSTGRESQL_MIGRATION_PLAN.md` com fases para inventário, migração de IDs string/UUID, integridade entre famílias, sessões, persistência Stripe, transações concorrentes, RLS real, backup, rollback e critérios de aceite.
- README e checklist de release agora apontam explicitamente para o plano e exigem homologação de banco gerenciado antes do corte.
- **Nenhuma integração PostgreSQL foi ligada ao runtime.** O store atual continua sendo JSON local; o esquema SQL é apenas uma base de arquitetura e não corresponde integralmente ao modelo atual. Não foi escolhido provedor nem fornecidas credenciais, portanto não foi feita migração de dados.
- Não houve execução de testes, lint, build ou integração SQL nesta rodada; GitHub Actions não foi acionado por falta de créditos.

- Login: foi mantida a separação entre limite por conta/IP e limite global por IP. Não limpar o limitador compartilhado após login válido evita que autenticações válidas sejam usadas para contornar a proteção contra força bruta; testes recentes ainda precisam ser executados.

## Revisão adicional de validações de domínio/API

- Reforçada a validação de resgate de recompensas: custo em estrelas precisa ser inteiro positivo dentro da faixa segura e o saldo precisa ser inteiro finito e não negativo. Foram adicionados testes para `NaN`, infinito, frações, valores negativos e inteiros fora do limite seguro; execução dos testes ainda pendente.
- A edição de missões agora verifica que o perfil infantil atribuído pertence à mesma família autenticada, ou que o destino é `all`.
- Cadastro e edição de recompensas agora validam que o perfil autorizado pertence à família autenticada; o custo editado também respeita o limite de 1 a 1000 estrelas. Testes de integração da API ainda são necessários.
- Mantida a proteção compartilhada por IP contra força bruta: um login válido não limpa o limitador global do IP, para evitar que autenticações válidas sejam usadas para contornar o limite.

- Endpoints de missão agora rejeitam dias da semana desconhecidos ou duplicados tanto na criação quanto na edição; a edição também valida propriedade familiar do perfil atribuído.
- Limites de resgate de recompensas são validados como inteiros finitos não negativos antes de persistir, evitando `Infinity` ou valores malformados no JSON local.
- A regra de resgate agora rejeita contadores e limites de resgates que não sejam inteiros finitos não negativos, com testes de regressão adicionais. Os testes ainda não foram executados nesta sessão.
- `needsSecretRehash` agora só considera atual o formato scrypt canônico, com salt hexadecimal de 16 bytes e chave derivada de 64 bytes; formatos incompletos ou malformados são marcados para migração. Foram adicionados testes de regressão. Os testes ainda precisam ser executados em ambiente de CI funcional.
- Recuperação de senha: quando o provedor de e-mail retorna falha HTTP ou a chamada de rede falha, o token recém-criado é invalidado por hash e família antes de responder erro, evitando deixar ativo um token que não foi entregue. A alteração ainda precisa de teste de integração com falhas HTTP e de rede simuladas.
- Validação de senha agora limita o tamanho a 256 caracteres antes do hash scrypt, reduzindo custo computacional abusivo em entradas excessivamente grandes; foi adicionado teste de regressão para o limite. Execução dos testes ainda pendente.
- Endurecimento de validação HTTP: criação/edição de perfis infantis agora rejeita avatar, tema, status e tipos de data inválidos em vez de confiar apenas nos tipos TypeScript. Criação/edição de missões rejeita categorias e frequências desconhecidas e horários fora de `HH:MM` válido; aprovação deve ser booleana. A validação por API precisa de testes de integração e verificação de build.


## Auditoria de integridade dos utilitários de segurança — 16/10/2026

- A revisão dos arquivos completos encontrou conteúdo duplicado e trechos truncados em `src/domain/security.ts` e `src/domain/security.test.ts`, que não eram visíveis em resumos parciais. Ambos foram reconstruídos com definições únicas e sintaxe coerente, preservando compatibilidade com hashes legados, formato scrypt canônico, reset de senha, validação de e-mail/senha, sanitização e rate limiting.
- A suíte de segurança foi reescrita para cobrir hashes modernos e legados, rejeição de hashes malformados antes do KDF, limite de senha de 256 caracteres, token de recuperação, sanitização, e-mail e limite de tentativas.
- **Importante:** esta é uma correção estática no repositório remoto. Não foram executados testes, lint ou build nesta sessão; a suíte precisa ser executada em ambiente Node/TypeScript antes de considerar a correção validada.

- Recompensas: cadastro e edição agora rejeitam custos fracionários em estrelas em vez de arredondá-los silenciosamente; o custo precisa ser inteiro seguro de 1 a 1000, alinhado à regra de domínio de resgate.
- Interface de autenticação alinhada ao limite de senha do servidor: campos de cadastro e redefinição limitam a entrada a 256 caracteres e as mensagens informam o intervalo permitido (8–256).

- CI: workflow alterado para execução manual via `workflow_dispatch`, sem disparos automáticos em push/PR, para preservar o orçamento de GitHub Actions. Testes, lint e build permanecem definidos, mas não foram executados.
- Rate limiter: ao atingir a capacidade de chaves, novas chaves falham fechadas em vez de expulsar entradas e apagar bloqueios ativos; foi adicionada cobertura de regressão para esse cenário. Ainda requer execução da suíte.


## Validação regional e evidência de CI — 16/10/2026

- O resolvedor de Price ID regional agora rejeita ciclos de cobrança inesperados em runtime, em vez de interpretar qualquer valor diferente de `yearly` como mensal. Foi adicionado teste de regressão para ciclo inválido.
- Os testes de preço regional agora deixam explícito que a política aplica EUR aos países europeus atualmente suportados, incluindo Reino Unido e Suíça; isso documenta a política comercial atual, não uma afirmação de que esses países usam o euro como moeda oficial.
- Corrigidas referências contraditórias neste status e no checklist de produção: CI é exclusivamente manual no momento e nenhum commit recente deve ser tratado como validado sem uma execução registrada. O teste de regressão, lint e build não foram executados nesta alteração.


## Integridade do razão de estrelas — 16/10/2026

- O cálculo de saldo agora ignora lançamentos fracionários ou fora do intervalo seguro e falha fechado para zero quando a soma acumulada deixa de ser um inteiro seguro, evitando saldo infinito/impreciso que pudesse autorizar resgates indevidos.
- Criação e edição de missões agora rejeitam recompensas fracionárias em estrelas em vez de arredondar silenciosamente o valor editado. Foram adicionados testes de domínio para lançamentos fracionários e soma fora do intervalo seguro; não foram executados nesta rodada.


## Integridade dos testes de segurança — 16/10/2026

- Reparado `src/domain/security.test.ts`, que continha blocos de teste duplicados e trechos truncados no caso de senha excessivamente longa, deixando o arquivo sintaticamente inválido. A cobertura foi reorganizada em testes únicos para senhas acima de 256 caracteres, hashes scrypt malformados, limite de chaves do rate limiter e preservação de bloqueios ativos.
- Corrigido o fixture do teste de sanitização para inserir um byte NUL real sem depender de escape textual ambíguo.
- A correção foi gravada na branch, mas não foi executada por Node/CI; a sintaxe e a suíte ainda precisam ser verificadas num ambiente de execução. Não considerar esta correção validada apenas por revisão do conteúdo.

- Atualizado o script `npm test` para incluir explicitamente `src/domain/security.test.ts`; antes, o arquivo não era chamado pelo comando padrão apesar de conter regressões de segurança. O comando não foi executado nesta rodada.

## Idioma e geolocalização — 16/10/2026

- Corrigida a seleção automática de idioma na tela de entrada: o país detectado pelo proxy continua controlando a moeda/preço, mas não sobrescreve o idioma do navegador. Isso evita, por exemplo, forçar inglês para pessoas em Portugal que usam o navegador em português.
- Corrigido comentário desatualizado do endpoint `/api/region`: sem cabeçalhos geográficos confiáveis, o frontend e o checkout mantêm o fallback BRL.
- A alteração foi revisada no código e registrada na branch; build e testes de interface ainda não foram executados.

## Ambiente de desenvolvimento — 16/10/2026

- Declarada em `package.json` a versão mínima de Node.js `>=20.19.0`, alinhada à necessidade de um runtime moderno para a stack Vite atual.
- README atualizado para usar `npm ci`, reproduzindo as dependências do lockfile em vez de resolver versões novamente.
- Checklist de produção agora exige validar a versão de Node e instalar a partir do lockfile. Essas alterações de configuração/documentação não substituem a execução de `npm ci`, testes, lint e build; ainda pendentes.
