# PROJECT_STATUS.md — Rotina Mágica

**Auditoria complementar:** 16 de outubro de 2026  
**Branch de trabalho desta rodada:** `integration/pointsy-ledger-isolation`  
**Branch base do produto:** `feat/mission-scheduling-premium-templates-stripe-lumi`  
**Estado desta branch:** hardening incremental e testes de regressão adicionados; build, lint e testes ainda precisam ser executados no ambiente do projeto.

> **Importante sobre a auditoria anterior:** a versão deste documento que estava em `main` registrava build/lint aprovados e 26 testes passando. Esses resultados históricos não foram reproduzidos nesta sessão e não devem ser considerados validação das novas alterações desta branch.

---

## 1. Melhorias implementadas nesta branch

### Liberação de missões por horário

- O cadastro de missão agora inclui um horário opcional de liberação.
- Missões sem horário permanecem disponíveis durante todo o dia programado.
- Missões com horário ficam visíveis, mas bloqueadas até atingir o horário local configurado.
- A tela infantil atualiza o estado de liberação sem exigir recarregar a página.
- Cada nova missão guarda o fuso IANA do navegador (por exemplo, `America/Sao_Paulo`).
- A API do servidor valida o formato `HH:MM`, o fuso, o dia programado e a hora real antes de aceitar a conclusão. Isso evita depender apenas do botão desabilitado no frontend.
- O histórico de conclusão usa a data local da missão, e não a data UTC arbitrária.
- Foram adicionados três testes unitários focados em disponibilidade durante todo o dia, desbloqueio por horário e data/fuso. Eles ainda precisam ser executados.

**Limitação de dados antigos:** missões salvas antes da introdução do campo `timeZone` não possuem o fuso original. Para elas, a regra usa o fuso local do runtime até que sejam editadas/reconfiguradas.

### Biblioteca de modelos Premium

- Nova biblioteca em `src/domain/templates.ts` com 8 modelos de missões e 6 modelos de recompensas familiares.
- Os modelos preenchem o formulário para que os responsáveis possam revisar e personalizar título, descrição, estrelas, horário e aprovação antes de salvar.
- A biblioteca aparece como benefício Premium. O cadastro manual de missões e recompensas continua disponível para o plano gratuito.
- A comunicação da landing page e a comparação de planos foram ajustadas para mostrar esse benefício sem prometer exportações de relatórios ou suporte prioritário que não foram validados como funcionalidades reais.

### Checkout e confirmação Stripe

- O checkout deixou de devolver o endereço fictício `?checkout=ready`; o servidor agora solicita ao Stripe uma sessão de Checkout real em modo assinatura.
- O servidor seleciona o Price ID por moeda e ciclo, em vez de confiar em preços enviados pelo navegador.
- O retorno do checkout é verificado consultando a sessão diretamente no Stripe e conferindo se pertence à família autenticada.
- O webhook valida a assinatura HMAC do Stripe sobre o corpo bruto e exige um timestamp dentro da tolerância definida.
- Os IDs dos eventos Stripe são persistidos para evitar processar repetidamente um mesmo evento. A lista é limitada às 10.000 entradas mais recentes.
- O plano Premium só é ativado por uma sessão de assinatura concluída e paga, ou pela confirmação de uma assinatura ativa/trialing. O retorno à página de sucesso, sozinho, não concede Premium.
- O checkout usa `APP_URL` e exige HTTPS em produção.

**Ainda não homologado:** não há confirmação de uma cobrança de teste ou produção nesta sessão. Para funcionar no ambiente publicado, o Stripe precisa ter produtos e Price IDs recorrentes configurados, os segredos precisam estar nas variáveis privadas do servidor e o endpoint de webhook precisa estar registrado no Dashboard. Não coloque chaves secretas no frontend nem no Git.

### Voz da Lumi

- A seleção de voz agora dá preferência ao idioma/locale exato e a vozes instaladas que indiquem síntese natural/online.
- O tom e a velocidade foram moderados para reduzir a impressão metálica em algumas vozes.
- O texto narrado ficou mais conversacional.

**Limitação:** a Web Speech API usa o catálogo de vozes disponível no navegador/sistema operacional. Portanto, a voz pode continuar robotizada em dispositivos que só tenham vozes básicas. Uma voz realmente consistente e natural exigiria integrar um provedor TTS com voz apropriada, credenciais no servidor, limites de uso e controle de custos.

---

## 2. Variáveis necessárias para o Stripe

O arquivo `.env.example` lista as variáveis esperadas. Em produção, configure-as no gerenciador de segredos do serviço de hospedagem:

- `APP_URL`: URL pública HTTPS da aplicação.
- `STRIPE_SECRET_KEY`: chave secreta de teste ou produção, conforme o ambiente.
- `STRIPE_WEBHOOK_SECRET`: segredo do endpoint de webhook correspondente àquele ambiente.
- `STRIPE_PRICE_MONTHLY_ID_BRL` / `STRIPE_PRICE_YEARLY_ID_BRL`.
- `STRIPE_PRICE_MONTHLY_ID_USD` / `STRIPE_PRICE_YEARLY_ID_USD`.
- `STRIPE_PRICE_MONTHLY_ID_EUR` / `STRIPE_PRICE_YEARLY_ID_EUR`.

As variáveis legadas `STRIPE_PRICE_MONTHLY_ID` e `STRIPE_PRICE_YEARLY_ID` continuam aceitas como fallback para BRL.

Os Price IDs devem corresponder aos valores publicados no produto, incluindo moeda e periodicidade: BRL R$ 14,90/mês e R$ 119,90/ano; USD US$ 4,99/mês e US$ 39,99/ano; EUR € 4,49/mês e € 35,99/ano. Confirme os preços e o desconto anual no Stripe Dashboard antes de vender.

Registre o endpoint HTTPS `/api/billing/webhook` no Stripe e habilite os eventos `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated` e `customer.subscription.deleted`. Use o `STRIPE_WEBHOOK_SECRET` fornecido especificamente para aquele endpoint e ambiente.

A localização regional só deve depender de cabeçalhos injetados por uma camada confiável de CDN/proxy (Cloudflare ou Vercel). Sem um país confiável, a moeda de fallback é BRL. Confirme como a hospedagem configura esses cabeçalhos antes de liberar vendas internacionais.

---

## 3. Validação pendente

Foi feita uma revisão estática das alterações e dos fluxos no código remoto. As verificações de execução abaixo **não foram executadas nesta sessão**:

- `npm test`, incluindo os novos testes de horário.
- `npm run lint`.
- `npm run build`.
- Testes integrados do checkout com Stripe em modo de teste.
- Testes visuais da liberação de missões e dos formulários nos breakpoints definidos pelo prompt mestre.
- Homologação de preços para BRL, USD e EUR.
- Testes de webhook para assinatura inválida, repetição de evento, renovação, atraso e cancelamento de assinatura.
- Testes reais da qualidade da voz em Chrome/Android, Safari/iOS e outros navegadores suportados.

Antes de considerar a cobrança pronta para produção, executar essas verificações no checkout real do repositório e configurar os segredos no ambiente de deploy.

---

## 4. Próximas oportunidades para o Premium

Estas são **ideias de produto**, não funcionalidades que devam ser anunciadas como prontas até serem implementadas e testadas:

1. Rotinas completas por faixa etária, objetivo e período do dia, com instalação de uma rotina inteira em poucos cliques.
2. Relatório semanal para os responsáveis: missões feitas, consistência, categorias trabalhadas e evolução sem rankings entre crianças.
3. Lembretes opcionais para os responsáveis, com janela silenciosa e controles de frequência.
4. Mais temas visuais e acessórios cosméticos para personalizar a Lumi.
5. Rotinas duplicáveis e calendários por criança, mantendo limites e permissões aplicados pelo servidor.
6. Voz natural consistente da Lumi por meio de um serviço de TTS com limites de uso e custo monitorado.

Como o produto trata dados infantis, os lembretes e a gamificação devem continuar opcionais e positivos, sem rankings públicos, culpa ou notificações excessivas.

---

## 5. Estimativa de conclusão do escopo desta tarefa

Percentuais estimados a partir da implementação, configuração e validação necessárias — não da quantidade de arquivos editados:

| Área | Implementação estimada | Testes automatizados/execução real nesta sessão |
| :--- | :---: | :---: |
| Regras de horário e fuso das missões | 85% | 0% |
| Biblioteca de modelos Premium | 90% | 0% |
| Integração de checkout e webhook Stripe | 75% | 0% |
| Ajustes de voz da Lumi via navegador | 60% | 0% |
| **Escopo solicitado, no total** | **78%** | **0%** |

**Não considerar o produto pronto para produção neste momento.** As principais dependências restantes são executar build/lint/test, validar a interface com navegador real, configurar e testar Stripe em modo sandbox e confirmar o comportamento em múltiplos fusos/navegadores.

## 6. Integração Pointsy e hardening complementar

Branch: `integration/pointsy-ledger-isolation`  
Pull Request: https://github.com/kovacsruan-stack/rotina-magica/pull/4

### Alterações adicionais nesta branch

- Teste de isolamento do ledger: transações de outra família com o mesmo identificador de criança não alteram o saldo.
- Validação compartilhada de seleção de dias da semana e data de nascimento, com novos testes unitários.
- Remoção da data de nascimento fictícia no cadastro inicial; a data é opcional e validada quando fornecida.
- Bloqueio para que membros convidados não excluam toda a família.
- Exclusão de conta remove membros convidados, convites pendentes, sessões e tokens de recuperação; quando existe uma assinatura Stripe potencialmente ativa, o servidor tenta cancelá-la antes de excluir os dados.
- Exportação omite hashes/estado interno do PIN e identificadores internos de cliente/assinatura Stripe.
- Validação de associação de crianças ao criar/editar missões e recompensas; rejeita crianças de outra família ou arquivadas.
- Validação de dias e frequência da missão e limites de resgate/custo de recompensa.
- Rate limiting deixou de ler diretamente `X-Forwarded-For`. O servidor usa `req.ip`; configure `TRUST_PROXY_HOPS` somente após verificar a topologia do proxy no deploy.
- CI passou a disparar para branches `integration/**` e PRs direcionados a elas.
- Service worker atualizado para registrar cache writes no ciclo correto do evento, clonar respostas antes da entrega e invalidar o cache anterior.

### Validação da integração

O GitHub Actions criou execuções, mas os jobs terminaram imediatamente com `runner_id: 0`, sem steps ou logs acessíveis. Portanto, lint, testes e build permanecem **não verificados**. Não interprete o status de falha como diagnóstico do código: o runner não forneceu informação suficiente para determinar a causa.

Antes de mesclar:
- [ ] Recuperar a execução do GitHub Actions com runner/logs disponíveis.
- [ ] Executar `npm run lint`, `npm test` e `npm run build`.
- [ ] Testar exclusão de conta com assinatura Stripe de teste e sem assinatura.
- [ ] Testar autorização de titular versus membro convidado.
- [ ] Testar tentativas de atribuir missões/recompensas a IDs de outra família.
- [ ] Confirmar `TRUST_PROXY_HOPS` com a topologia real do deploy.

## 7. Baseline ponderada de conclusão do produto

Estimativa de engenharia feita em 16/10/2026, baseada nos fluxos presentes no repositório e nas validações ainda pendentes. Os percentuais são uma avaliação de prontidão, não métricas automáticas do GitHub.

| Domínio | Peso | Implementação estimada | Contribuição |
| :--- | ---: | ---: | ---: |
| Regras de negócio e missões | 25% | 85% | 21,25 |
| UX e telas | 15% | 70% | 10,50 |
| Segurança e isolamento | 20% | 75% | 15,00 |
| Pagamentos e assinaturas | 15% | 70% | 10,50 |
| Persistência e migração | 10% | 55% | 5,50 |
| Testes automatizados e E2E | 10% | 50% | 5,00 |
| Observabilidade e operação | 5% | 25% | 1,25 |
| **Total estimado de implementação** | **100%** |  | **69%** |

### Leitura correta do percentual

- **Implementação funcional estimada: 69%.** Existem fluxos importantes e regras no código, mas isso não significa que tudo passou em execução real.
- **Prontidão para lançamento estimada: 40%.** A redução reflete CI sem runner/logs, ausência de homologação E2E, Stripe sandbox não confirmado e migração/produção ainda não verificadas.
- **Conclusão do produto: faltam aproximadamente 31 pontos percentuais de implementação**, além da validação de release. O caminho crítico não é adicionar mais telas: é testar e estabilizar os fluxos de autenticação, permissões, ledger, Stripe e persistência.

### Bloqueadores para declarar pronto para venda

1. CI executando lint, testes e build com logs acessíveis.
2. Testes de API de autorização e isolamento entre famílias.
3. Homologação Stripe em sandbox para checkout, webhook repetido, renovação, atraso, cancelamento e portal.
4. Teste de exclusão de conta com e sem assinatura ativa.
5. Migração e restauração de backup verificadas em PostgreSQL real.
6. Testes de navegador/mobile para calendário, relatórios, PWA e voz da Lumi.

Não publicar cobrança real nem declarar conformidade de produção antes de resolver esses bloqueadores.


## 8. Hardening adicional após a baseline de 16/10/2026

- **Rate limiting com memória limitada:** a classe RateLimiter agora varre registros expirados periodicamente, limita o número de chaves e recusa novas chaves quando a capacidade está cheia, sem expulsar bloqueios existentes. Continua sendo local por processo; aplicações com múltiplas instâncias precisam de um limitador compartilhado.
- **Cabeçalhos de país protegidos:** a escolha automática de moeda deixa de confiar em cabeçalhos de geolocalização por padrão. Para usar Cloudflare/Vercel, configurar TRUST_GEOIP_HEADERS=true e TRUST_PROXY_HOPS corretamente; a infraestrutura precisa remover valores falsificados pelo cliente e bloquear bypass da origem. Sem configuração confiável, o fallback é BRL.
- **Testes adicionados:** capacidade máxima do rate limiter e comportamento de bloqueio quando a tabela de chaves está cheia.
- **Validação ainda pendente:** estas alterações foram feitas remotamente via API do GitHub. Não foram executados testes, lint ou build localmente; a CI precisa produzir logs válidos antes de afirmar que estão aprovados.


## 9. Recuperação de senha e navegação de produção

- Adicionado envio transacional de recuperação via Resend REST API, com link de uso único, token de 15 minutos, timeout de rede, chave de idempotência e invalidação do token se o envio falhar.
- Links usam fragmento em vez de query string para reduzir exposição do token em logs/referers. A SPA lê o token uma vez, limpa a URL e abre o formulário correto; suporte de compatibilidade para links antigos com query permanece.
- Limites por IP agora também protegem criação de contas e solicitação/confirmação de recuperação de senha. Continuam por processo e exigem store distribuído para múltiplas instâncias.
- Os cabeçalhos passaram a usar `Referrer-Policy: no-referrer` para evitar a propagação de URLs que possam ter contido dados sensíveis.
- Corrigido o wildcard do fallback SPA para corresponder à versão Express 4 indicada no package.json.
- **Pendência operacional:** configurar `RESEND_API_KEY`, `EMAIL_FROM` e `APP_URL` no deploy; configurar domínio remetente/verificação no provedor. Nenhum e-mail real foi enviado nesta sessão.


## 10. Rebaseline após hardening de autenticação e operação

Data: 16/10/2026. Esta é uma revisão de engenharia posterior à baseline de 69% descrita na seção 7. A estimativa considera a presença do novo fluxo de recuperação por e-mail, limites por IP, limites de memória dos limitadores, proteção de cabeçalhos, limpeza de tokens e a integração dos links com a SPA. Não atribui crédito por validação que não ocorreu.

| Domínio | Peso | Implementação estimada | Contribuição |
| :--- | ---: | ---: | ---: |
| Regras de negócio e missões | 25% | 85% | 21,25 |
| UX e telas | 15% | 72% | 10,80 |
| Segurança e isolamento | 20% | 85% | 17,00 |
| Pagamentos e assinaturas | 15% | 70% | 10,50 |
| Persistência e migração | 10% | 55% | 5,50 |
| Testes automatizados e E2E | 10% | 52% | 5,20 |
| Observabilidade e operação | 5% | 32% | 1,60 |
| **Implementação estimada revisada** | **100%** | | **71,85% ≈ 72%** |

**Prontidão para lançamento mantida em aproximadamente 40%.** O novo código ainda não foi executado em ambiente de teste, o provedor de e-mail não foi configurado nem homologado, CI continua encerrando jobs com `runner_id=0` sem steps/logs, e Stripe/PostgreSQL/browser continuam sem validação end-to-end.

Configuração antes de homologar recuperação de senha:
- [ ] Definir `RESEND_API_KEY`, `EMAIL_FROM` e `APP_URL` no ambiente privado.
- [ ] Verificar domínio/remetente e entrega de e-mail.
- [ ] Testar token válido, expirado, reutilizado, envio recusado e login após redefinição.
- [ ] Confirmar que o token não fica na barra de endereço/histórico e que sessões antigas são invalidadas.
- [ ] Rodar lint, testes e build depois de recuperar runner/logs.

- A construção de links e validação de tokens de recuperação foram extraídas para um módulo de domínio reutilizável e receberam testes unitários. O script `npm test` inclui agora essa nova suíte; não afirmar aprovação até execução com logs.

- Observabilidade mínima adicionada: endpoints públicos de liveness/readiness, identificador de requisição gerado no servidor e logs JSON sem query string nem corpos de requisição. Isso melhora diagnóstico, mas não substitui métricas/alertas e continua sem validação executada.

- A seleção regional foi isolada em `src/domain/region.ts`: cabeçalhos só podem definir a moeda com opt-in e proxy confiável, e regras BRL/EUR/USD têm testes dedicados incluídos na suíte `npm test`. A validação real permanece pendente.

- Billing: handlers de webhook passaram a ignorar eventos com timestamp anterior ao último aplicado e eventos de assinatura anterior quando já existe uma assinatura atual identificada. A confirmação do checkout persistirá customer/subscription IDs e um watermark temporal. A lógica tem teste unitário do comparador de timestamps, mas o fluxo completo ainda precisa de Stripe sandbox.

- Permissões: bloqueada a alteração de identidade da família e PIN parental por contas convidadas; somente o titular pode modificar essas configurações. Moeda regional estendida a Andorra, Mónaco, San Marino e Vaticano, com testes unitários.


## 11. Incrementos posteriores na branch de integração

- Corrigida a propagação da permissão de titular no snapshot retornado após revogar um responsável; snapshots agora refletem a identidade autenticada também nessa resposta.
- A resolução de eventos Stripe prioriza o vínculo persistido entre ID da assinatura e família; metadados são fallback para a primeira notificação de uma nova assinatura. Isso reduz o risco de metadados inconsistentes alterarem a família errada.
- A validação de limite de resgates foi centralizada no domínio e ganhou testes para valores opcionais, limites inválidos, limite inferior ao número de resgates já feitos, recompensa esgotada e isolamento entre famílias.
- Adicionado Dependabot para revisões semanais de dependências npm e GitHub Actions.
- Adicionado `docs/RELEASE-CHECKLIST.md` com critérios verificáveis para autenticação, isolamento, agenda/fusos, livro-razão, Stripe, PostgreSQL, PWA e deploy.
- **Sem mudança na prontidão de lançamento:** a suíte, lint e build ainda não foram executados com sucesso nesta sessão; CI segue sem logs de steps devido a falha inicial do runner.

## 12. Estimativa revisada após incrementos de integração

Esta estimativa mede a presença das funcionalidades e proteções no código, não sua validação em execução. É uma revisão de engenharia, não uma métrica automática.

| Domínio | Peso | Implementação estimada | Contribuição |
| :--- | ---: | ---: | ---: |
| Regras de negócio e missões | 25% | 85% | 21,25 |
| UX e telas | 15% | 76% | 11,40 |
| Segurança e isolamento | 20% | 89% | 17,80 |
| Pagamentos e assinaturas | 15% | 75% | 11,25 |
| Persistência e migração | 10% | 55% | 5,50 |
| Testes automatizados e E2E | 10% | 58% | 5,80 |
| Observabilidade e operação | 5% | 37% | 1,85 |
| **Implementação estimada** | **100%** | | **74,85% ≈ 75%** |

**Prontidão para lançamento: aproximadamente 40%, mantida.** A diferença para implementação é intencional: os incrementos ainda não passaram por execução de testes, CI com logs válidos, homologação Stripe, validação de migração/backup nem testes reais em navegador/dispositivo.

- Exportação de dados: endpoint e interface agora reservam a exportação completa ao titular da família, mantendo a regra no servidor e evitando expor dados familiares completos por uma conta convidada.

- Reforço de permissões: a exportação completa de dados está restrita ao titular tanto na API quanto na interface; o bloco de compartilhamento de acessos não mostra ações para responsáveis convidados. O percentual de implementação permanece arredondado em 75%; prontidão de lançamento permanece em 40% até validação executada.

- UX e internacionalização: formulário de recompensa suporta limite opcional de resgates e informa o limite atingido. Sanitização textual preserva nomes internacionais em Unicode e elimina caracteres de controle; testes adicionados. Essas alterações foram comitadas na branch de integração, mas ainda aguardam CI verde.

- Reprodutibilidade do ambiente: `package.json` agora declara Node.js `>=22.18.0` e `.nvmrc` fixa `22.18.0`, alinhando execução local e CI com a execução nativa de testes TypeScript. Ainda falta lockfile npm e uma execução CI com logs para confirmar a cadeia completa.

- Agendamento: validação IANA de fuso horário centralizada e coberta por testes; edição não deixa uma missão nova cair implicitamente no fuso do servidor quando o campo é limpo.

- Exclusão LGPD: a regra de segurança da assinatura foi extraída para a camada de domínio e ganhou testes. Status `active`/`past_due` sem ID Stripe bloqueia a exclusão; assinatura identificada precisa de cancelamento confirmado antes de apagar os dados.

- Internacionalização: idioma inicial agora pode seguir país inferido por cabeçalhos de borda confiáveis (BR/PT → português; demais países conhecidos → inglês), sem sobrescrever escolha manual salva; se a região não estiver disponível, mantém o idioma do navegador. Testes cobrem o mapeamento regional.


## 13. Reforço final de recompensas e validação de entradas

- A loja infantil agora mostra recompensas cujo limite foi atingido como **Esgotado/Sold out** e desabilita o botão de resgate, em vez de permitir uma tentativa que o servidor necessariamente recusaria.
- Perfis infantis arquivados não podem solicitar resgates, mesmo se uma chamada de API for feita diretamente. A regra de domínio recebeu teste de regressão.
- A validação de limite de resgates também rejeita contadores existentes inválidos antes de aceitar a opção sem limite.
- Estrelas de missão e custos de recompensa precisam ser inteiros dentro dos limites definidos; a API não arredonda mais valores fracionários silenciosamente.
- Rótulos de ícones de missões/recompensas são sanitizados e limitados a 16 caracteres antes de persistir.
- A suíte, lint e build seguem **não verificados**: os últimos workflows de push e pull request encerraram antes dos steps, sem logs úteis (runner_id=0). Não inferir aprovação ou erro de código a partir desses resultados.

- Portabilidade LGPD: exportação completa inclui agora os registros de responsáveis ativos e desativados, sem hashes de senha, além de `schemaVersion` para identificar o formato do arquivo. Segredos de sessão, tokens e IDs internos de cobrança continuam fora do export.

- Cobrança: checkout agora bloqueia a abertura de uma nova assinatura enquanto existir um ID Stripe ainda associado à família, incluindo estados ainda não reconciliados. O comportamento está coberto por teste unitário; eventos sandbox e fluxos concorrentes de criação de sessão ainda precisam de homologação.
- UX: ícones de recompensa salvos em modelos aparecem tanto na loja infantil quanto na área dos responsáveis; nomes legados conhecidos são convertidos para emoji e valores desconhecidos caem para um ícone seguro. Nova suíte `src/domain/localization.test.ts` foi incluída no `npm test`.
- Agendamento: adicionados testes para mudança de horário de verão em `America/New_York` (salto de primavera e repetição de hora no outono). Os testes foram escritos, mas não executados com sucesso nesta sessão.

- Reestimativa após UX de recompensas, bloqueio de perfis arquivados e prevenção de checkout duplicado: implementação aproximada de **75%**; prontidão de lançamento permanece em **40%** até CI executável e homologação end-to-end. A diferença é intencional e não representa teste aprovado.

- Exclusão LGPD ponta a ponta: a área de privacidade agora oferece exclusão permanente apenas ao titular, exigindo senha atual e digitação exata do nome da família. O endpoint aplica a mesma validação no servidor e limita tentativas; o token local só é removido após confirmação de sucesso. Falha no cancelamento Stripe preserva os dados.

- Billing guard adicional: o status local `inactive` não é mais tratado como prova de que a assinatura Stripe terminou quando ainda existe um ID associado. A exclusão exige cancelamento confirmado para esse caso; há teste unitário, ainda não executado.

- Persistência: o cache em memória acompanha a versão do estado PostgreSQL e ignora refresh/commit local que chegaria depois de uma versão mais nova já observada. Isso evita regressão local por respostas concorrentes fora de ordem; a arquitetura JSONB em linha única ainda precisa ser avaliada para escala.

- Migração: o importador valida identidade e vínculo de tenant antes de gravar no PostgreSQL e interrompe a operação em caso de inconsistência, preservando o estado atual. Falta validar com uma cópia anonimizada representativa antes de produção.

- Operação: servidor fecha conexões HTTP e o pool PostgreSQL ao receber `SIGINT`/`SIGTERM`, com timeout de segurança para shutdown. A nova suíte `src/utils/reminders.test.ts` cobre storage bloqueado e histórico de lembretes; execução aguarda CI funcional.

- A validação do importador agora é uma unidade de domínio testável (`src/domain/migration-validation.ts`) e tem cobertura para identidades duplicadas, tenant inexistente e tokens/ledger inconsistentes; ainda sem execução confirmada.

- Resiliência do cliente: `src/api.ts` trata navegadores que bloqueiam `localStorage`; a leitura de sessão falha fechada sem quebrar a tela inicial, o logout não trava e a falha de persistência de token informa o problema ao usuário. Ainda falta validar manualmente os cenários em Safari/iOS e navegação privada.

- A consistência de versão PostgreSQL usa uma função pura testada em `src/domain/persistence.test.ts`; os testes estão incluídos no comando `npm test`, aguardando CI funcional.

- Internacionalização resiliente: leitura/gravação da preferência de idioma agora trata `localStorage` bloqueado; seleção de idioma continua ativa na sessão e usa o idioma do navegador como fallback. A validação manual em Safari/iOS e modo privado ainda está pendente.

- Sessão do cliente: o token ativo pode continuar em memória na aba se o storage ficar indisponível após autenticação; se um novo token não puder ser persistido, a aplicação tenta revogar a sessão recém-criada e não mantém o fallback. A persistência entre recargas exige storage disponível.

- Integridade do ledger reforçada: solicitações de resgate agora recusam registros persistidos com custo/saldo/contador/limite malformados; a migração valida custo e contagem das recompensas, coerência do limite e valores finitos das transações. Foram adicionados testes de regressão em `rules.test.ts` e `migration-validation.test.ts`. CI ainda não comprova execução.

- Compatibilidade retroativa confirmada no código para recompensas legadas com `redemptionLimit=0` (ilimitado); testes de domínio e migração cobrem o caso. Execução ainda pendente de CI funcional.

- A migração agora verifica referências de tenant cruzadas quando o registro referenciado existe (criança, missão ou recompensa), sem rejeitar referências históricas ausentes que possam existir em dados antigos. Cobertura de testes adicionada para ledger, conclusão e resgate entre famílias; ainda sem execução comprovada.

- Billing: a proteção contra checkout duplicado agora bloqueia `active` e `past_due` mesmo se o ID da assinatura tiver sido perdido, evitando criar uma segunda cobrança a partir de um estado inconsistente. Testes adicionados; ainda não executados por CI.

- Testes de domínio adicionais cobrem autorização de recompensa restrita a uma criança específica, além dos cenários de limite e dados malformados.
