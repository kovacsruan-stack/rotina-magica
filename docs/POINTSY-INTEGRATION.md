# Integração de padrões do Pointsy no Rotina Mágica

Data da análise: 2026-10-16

## Objetivo

Reaproveitar padrões de engenharia, sem substituir o produto atual nem copiar componentes incompatíveis de outra stack.

Referência analisada: [Highfivery/Pointsy](https://github.com/Highfivery/Pointsy), licença MIT. A licença permite reutilização e modificação, desde que o aviso de copyright e a licença sejam preservados em cópias ou partes substanciais. Esta primeira integração aplica um padrão de teste inspirado na arquitetura do projeto, sem copiar seu código-fonte.

## O que foi integrado nesta branch

- Reforçado o teste de saldo de estrelas em `src/domain/rules.test.ts`: uma transação de outra família com o mesmo `childId` e valor alto não pode alterar o saldo consultado.
- Ajustado o CI em `.github/workflows/ci.yml` para executar em pushes e PRs das branches `integration/**`, além de `main` e `feat/**`.
- Corrigido o ciclo de cache do service worker: as tarefas de cache são registradas com `event.waitUntil` durante o evento, as respostas são clonadas antes de serem entregues ao navegador e o cache do shell foi versionado para invalidar a versão anterior.
- Endurecidas as rotas em `server.ts`: um responsável convidado não pode excluir toda a família; exclusão remove membros e convites órfãos e tenta cancelar uma assinatura Stripe potencialmente ativa antes de apagar os dados.
- Corrigido o uso direto de `X-Forwarded-For` para rate limiting: agora o servidor usa `req.ip` e só confia na cadeia de proxy se `TRUST_PROXY_HOPS` estiver configurado explicitamente.
- Corrigida a exportação de dados para omitir hashes/estado interno de PIN e identificadores internos do Stripe.
- Removida a data de nascimento fictícia inserida automaticamente no primeiro perfil infantil.
- Adicionada validação de data de nascimento real, idade, avatar e tema visual dos perfis infantis.
- Endurecida a validação de dias e frequência ao criar/editar missões.
- Bloqueada a reatribuição de missões e recompensas a crianças de outra família ou arquivadas.
- Limitado o custo de recompensa editada e validado o limite de resgates.
- Nenhuma tela ou stack foi substituída; a integração mantém o produto atual e minimiza mudanças estruturais.

## Mapeamento de arquitetura

| Área | Rotina Mágica atual | Padrão observado no Pointsy | Decisão |
|---|---|---|---|
| Isolamento familiar | Entidades têm `familyId`; regras e rotas devem filtrar por família | Cada linha de domínio possui `familyId`; testes de integração verificam isolamento | Adotar testes de isolamento em cada fluxo de leitura/escrita sensível |
| Saldo de estrelas | `StarTransaction[]`; saldo calculado a partir das transações | Ledger append-only e saldo derivado por soma | Preservar transações como histórico; correções devem ser novas transações compensatórias |
| Banco de dados | PostgreSQL atual guarda estado JSONB numa única linha | PostgreSQL relacional com Drizzle, índices e chaves estrangeiras | Planejar migração incremental; não trocar todo o banco nesta integração |
| Validação | Regras de domínio próprias e validações no servidor | Validação de fronteira com Zod | Avaliar schemas explícitos para payloads de rotas sem reescrever tudo de uma vez |
| Testes | Testes Node.js para domínio e segurança | Unitários, integração de banco e Playwright | Próxima etapa: testes de API com duas famílias e fluxos críticos no navegador |
| Autenticação/perfis | Sessões, PIN e membros familiares próprios | Separação explícita de papéis e revalidação de autorização nas rotas | Auditar cada rota com sessão de responsável, criança e membro convidado |
| PWA | Service worker próprio com cache restrito | Serwist e testes E2E para PWA | Não trocar o service worker; corrigir e validar o existente primeiro |

## Regras para a próxima integração

1. Toda operação deve derivar a família autorizada da sessão validada no servidor, não confiar num `familyId` enviado pelo cliente.
2. Toda leitura de missões, conclusões, recompensas, resgates e transações deve combinar o identificador do recurso com o `familyId` autorizado.
3. Saldo de estrelas deve ser derivado das transações. Evitar atualizar ou apagar transações históricas; registrar estornos e ajustes como novas transações.
4. Aprovação, resgate e estorno precisam ser idempotentes para que cliques repetidos ou webhooks repetidos não dupliquem estrelas.
5. Mudanças no esquema de persistência exigem migração versionada, backup, plano de rollback e teste contra PostgreSQL real ou ambiente compatível.
6. Nenhum padrão externo deve ser considerado validado até que lint, testes e build passem no branch de integração.

## Limitações desta entrega

- Não copia a aplicação Pointsy, não instala Drizzle/Next.js e não altera o schema de produção.
- O GitHub Actions iniciou as execuções, mas os jobs terminaram em falha em cerca de três segundos com `runner_id: 0` e sem steps/logs disponíveis. Isso não comprova falha de código nem aprovação de testes; a causa de infraestrutura/runner permanece indeterminada.
- Não foi possível executar `npm test`, `npm run lint` ou `npm run build` num ambiente local nesta sessão.
- A chamada de cancelamento Stripe na exclusão de conta foi implementada, mas não testada contra uma conta Stripe de sandbox.
- O checkout Stripe, autorização de todas as rotas e persistência PostgreSQL ainda precisam de homologação end-to-end.

## Critérios de aceite

- [ ] `npm run lint`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] CI verde no GitHub Actions
- [ ] Testes de API comprovam isolamento entre duas famílias
- [ ] Testes de idempotência para aprovação de missão, resgate e estorno
- [ ] Homologação Stripe em modo de teste


## Hardening adicional — rate limiting e moeda regional

- O rate limiter em memória agora tem limite de registros, expurgo periódico de chaves expiradas e comportamento fail-closed para novas chaves quando a capacidade se esgota. Isso evita crescimento ilimitado de memória por chaves arbitrárias; não substitui um rate limiter distribuído em múltiplas instâncias.
- A seleção de moeda não aceita cabeçalhos de país por padrão. CF-IPCountry/X-Vercel-IP-Country só são considerados quando TRUST_GEOIP_HEADERS=true e TRUST_PROXY_HOPS é maior que zero. A CDN/proxy precisa sobrescrever/remover esses cabeçalhos enviados pelo cliente e impedir bypass direto da origem. Sem essa configuração, a moeda volta para BRL.
- Não foi possível executar testes locais ou confirmar um runner GitHub Actions válido nesta sessão; as novas alterações ainda exigem npm test, npm run lint e npm run build.


## Recuperação de senha por e-mail

- Integração transacional via REST do Resend usando `RESEND_API_KEY` e `EMAIL_FROM`; exige `APP_URL` configurado e HTTPS em produção. O token de recuperação é enviado por e-mail e nunca vai no corpo HTTP em produção.
- Links de recuperação novos usam o fragmento da URL (`#resetToken=...`), evitando que o token seja enviado como parte da primeira requisição HTTP. A aplicação captura o valor, remove-o da barra de endereço e abre diretamente o formulário de nova senha. Links legados com query string também são aceitos e removidos ao carregar.
- As solicitações de recuperação, confirmações e cadastros possuem limites por IP. A limitação é local ao processo; para deploy com múltiplas instâncias, migrar para um rate limiter distribuído.
- Sem configuração de e-mail em produção, a rota conserva a resposta neutra para impedir enumeração de contas, não cria um token inutilizável e registra apenas um aviso operacional sem dados do usuário.
- A rota de fallback da SPA foi ajustada para a sintaxe de wildcard do Express 4, que é a versão declarada nas dependências.

- Expurgados tokens de recuperação consumidos/expirados ao iniciar novas solicitações para evitar crescimento histórico da coleção. Ao concluir redefinição, a interface remove o token da memória local e volta ao modo de login.

- Extraída a validação de token e a construção do link para `src/domain/password-reset.ts`, com testes independentes para formato, HTTPS em produção e uso do fragmento. A suíte passou a incluir `src/domain/password-reset.test.ts`; o resultado da execução permanece pendente.


## Operação e observabilidade mínima

- Adicionados `/health/live` (liveness) e `/health/ready` (readiness com leitura do armazenamento), sem retornar detalhes de infraestrutura ou dados de usuários.
- As respostas recebem `X-Request-ID` gerado no servidor. Logs JSON por requisição guardam método, caminho sem query string, status e duração; corpos, tokens, e-mails e dados infantis não são registrados.
- A observabilidade ainda é básica: não há métricas, tracing, alertas ou testes de restauração de backup integrados.

- Regras de cabeçalho geográfico e seleção BRL/EUR/USD extraídas para `src/domain/region.ts`, com testes para proxy não confiável, valores malformados e fallback de moeda. A suíte está listada em `npm test`, mas continua sem execução confirmada.

- Webhooks de assinatura guardam o timestamp do último evento aplicado e ignoram eventos antigos ou vinculados a uma assinatura anterior, para reduzir downgrades por entrega fora de ordem. A confirmação do checkout consulta o Stripe diretamente e persiste os IDs da assinatura/cliente para que o portal fique disponível mesmo antes da chegada do webhook. Homologação de eventos fora de ordem continua pendente.

- A moeda regional também reconhece os microestados europeus (Andorra, Mónaco, San Marino e Vaticano) que usam oficialmente o euro; testes cobrem esses códigos além da adoção búlgara de 2026.
- O endpoint de configurações agora impede responsáveis convidados de alterar o nome/identidade da família ou o PIN parental; essas alterações ficam reservadas ao titular.

- Adicionado checklist de release cobrindo autorização de contas convidadas, limites de resgate, cenários Stripe em sandbox, recuperação de senha, migração/backup PostgreSQL e validação PWA. O checklist é um plano de aceite, não evidência de execução.

- A exportação completa de dados familiares foi restringida ao titular no servidor, e a interface oculta o botão para responsáveis convidados. A API continua sendo a barreira de segurança; a ocultação visual é apenas UX.

- Limites de resgate de recompensas agora têm validação de domínio compartilhada, não aceitam decimais/texto/valores acima de 1000, não podem ser reduzidos abaixo dos resgates já contabilizados e são expostos no formulário do responsável. A disponibilidade mostra quando o limite foi atingido.
- `sanitizeText` preserva letras e nomes em scripts Unicode (por exemplo, chinês, cirílico e árabe) e remove caracteres de controle/formatação; testes cobrem limites inválidos e texto internacional.

- Validação de fuso horário IANA foi centralizada no domínio e testada para São Paulo, Lisboa, UTC e valores inválidos. Ao limpar o fuso no endpoint de edição, a API grava o fuso local resolvido em vez de depender silenciosamente do fuso do servidor.

- Exclusão de conta agora usa uma regra de domínio testável: se o estado de cobrança indica assinatura ativa/em atraso sem ID Stripe, a exclusão falha de forma segura; se existe assinatura não terminal, o servidor exige cancelamento confirmado antes de remover os dados.

- Idioma inicial: se não houver escolha manual salva, a aplicação usa o país retornado por metadados de borda confiáveis para selecionar português em Brasil/Portugal e inglês nos demais países. Se a geolocalização não estiver habilitada/disponível, mantém o fallback do idioma do navegador; uma escolha explícita do usuário nunca é sobrescrita.


- A loja infantil sinaliza recompensas esgotadas e impede nova solicitação no cliente; a API continua a validar o limite de forma autoritativa.
- Perfis arquivados são bloqueados na regra de domínio de resgate, com teste unitário.
- A API exige quantidades inteiras para estrelas de missões e custos de recompensa e sanitiza rótulos de ícones.

- Checkout bloqueia duplicidade quando uma assinatura Stripe ainda está associada à família, mesmo se o status local ainda estiver em sincronização. Isso não substitui teste de concorrência de sessões de checkout no sandbox.
- Ícones de recompensa agora são exibidos na loja infantil e na lista do responsável; nomes legados são mapeados com fallback seguro e cobertura unitária.
- Testes de agenda incluem transições de horário de verão; ainda aguardam execução em ambiente com CI funcional.
- Exportação LGPD inclui responsáveis ativos e desativados sem hashes de senha e adiciona `schemaVersion` para identificar o formato exportado.

- Estimativa de implementação atualizada para aproximadamente 75% após reforços de UX, autorização, cobrança e exclusão LGPD com reautenticação. Prontidão de lançamento continua em 40% porque nenhum teste/build está comprovadamente aprovado e a homologação real permanece pendente.

- Exclusão de conta agora tem ação explícita na área de privacidade, disponível apenas ao titular, com reautenticação por senha, confirmação exata do nome familiar e limite de tentativas no servidor. A sessão local só é removida após resposta de sucesso; a homologação com Stripe continua obrigatória.

- A regra de exclusão não presume que `inactive` significa assinatura terminal quando um ID Stripe ainda está associado; nesse caso, exige cancelamento confirmado antes de remover dados. Cobertura unitária adicionada, execução pendente.

- Persistência PostgreSQL: o snapshot em memória acompanha a versão monotônica da linha `rotina_magica_state`. Respostas de refresh que chegam atrasadas não substituem um snapshot mais novo, inclusive quando uma transação concorrente conclui durante a leitura. A mudança reduz regressões de leitura em concorrência, mas não remove a contenção do modelo JSONB singleton nem substitui testes multi-instância.

- Migração JSON→PostgreSQL: a validação prévia agora rejeita IDs duplicados, registros sem identidade, referências a famílias inexistentes, sessões/convites/tokens de recuperação inconsistentes e IDs Stripe processados duplicados antes de abrir a transação de importação. O script ainda precisa de teste com snapshots reais anonimizados e banco de homologação.

- Operação: `SIGINT`/`SIGTERM` agora iniciam encerramento gracioso do HTTP e do pool PostgreSQL, com limite de 10 segundos antes de fechar conexões restantes. O comportamento ainda precisa ser observado em deploy de homologação.

- A validação da migração foi extraída para `src/domain/migration-validation.ts`, com testes unitários para IDs duplicados, tenant inexistente, sessão órfã, tokens de convite/recuperação e ledger Stripe inválido. Os testes foram adicionados ao `npm test`, mas aguardam runner funcional.

- O acesso ao `localStorage` usado para a sessão foi protegido contra exceções do navegador: leitura bloqueada não derruba a inicialização, a remoção durante logout não interrompe a limpeza do estado e falhas ao persistir um novo token retornam uma mensagem acionável. A validação manual em navegadores com storage bloqueado continua pendente.

- A regra monotônica de versão do snapshot foi extraída para `src/domain/persistence.ts` e coberta por teste unitário; refreshes e commits usam a mesma regra.

- A preferência de idioma também é resiliente a falhas de `localStorage`: o app continua com o idioma do navegador e mantém a mudança em memória mesmo quando não pode persistir a escolha. A detecção regional opcional não falha se a leitura de storage estiver bloqueada.

- O token da sessão tem fallback apenas em memória para a aba já autenticada se o acesso ao armazenamento falhar depois do login. Se o token recém-emitido não puder ser persistido, a aplicação tenta revogar a sessão no servidor e limpa o fallback; não se promete persistência após recarregar o navegador.

- Defesa em profundidade do ledger: o domínio de resgates recusa custo, saldo, contador ou limite malformados antes de gerar débito; a migração JSON→PostgreSQL também recusa custos/contadores/limites inconsistentes e valores de transação não finitos. Os testes correspondentes foram adicionados, mas ainda não executados por um runner funcional.

- Compatibilidade de dados legados: `redemptionLimit=0` continua representando resgates ilimitados, tanto na regra de domínio quanto no validador de migração; foram incluídos testes para evitar bloquear snapshots antigos válidos.

- O validador de migração agora detecta referências conhecidas entre famílias em transações, missões, conclusões, recompensas e resgates. Referências históricas ausentes continuam toleradas, mas um vínculo cruzado confirmado cancela a migração. Testes de regressão adicionados; execução ainda pendente.

- Checkout também bloqueia estados de cobrança `active`/`past_due` quando o ID Stripe está ausente. Esse estado inconsistente deve ser reconciliado pelo suporte/Stripe; não pode liberar uma segunda assinatura paga. Testes de regressão adicionados.
