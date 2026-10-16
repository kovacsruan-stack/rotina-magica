# Status do Projeto — Rotina Mágica

**Atualização:** 16 de outubro de 2026

## Estado geral

- Repositório principal de destino: `kovacsruan-stack/rotina-magica`.
- Trabalho isolado em `migration/full-project-from-google-studio`; PR #1 permanece em rascunho e não foi mesclada.
- A execução CI #38830607601, no commit `d0bb609d07b9ee94aec3f75f46fe24a5ff4c7a9f`, terminou com sucesso em instalação, testes, validação TypeScript e build, mas não valida commits posteriores. As execuções recentes #38894398529 (HEAD `66f7f4deac2d15384cfb61c618a92f52e5a9150c`) e #38895564954 (HEAD `3fc2c73b9665950ed2c0d46c02c14473b81c1cc5`) falharam antes de iniciar etapas: o job `validate` veio com `runner_id: 0` e `steps: []`. O endpoint de logs retorna `BlobNotFound`; portanto, não há evidência de que a falha tenha ocorrido em testes ou build, nem resultado verde para o HEAD atual.
- A conclusão de build e testes de domínio/segurança não significa que o produto esteja homologado como SaaS ou pronto para produção.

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
- Workflow CI cobre testes de domínio/segurança, TypeScript e build; agora também é disparado por push na branch de trabalho, além da `main`, para facilitar a validação de alterações antes do merge.
- `verifySecret` compara o tamanho real em bytes UTF-8 no caminho de compatibilidade com segredos legados antes de chamar `timingSafeEqual`, evitando exceção quando duas strings têm o mesmo número de caracteres, mas comprimentos em bytes diferentes. Foi adicionado teste de regressão para esse caso.
- `sanitizeText` normaliza limites de tamanho inválidos e negativos para impedir comportamento inesperado ao limitar entradas; foram adicionados testes para limite negativo e `NaN`.
- `calculateChildStarBalance` ignora valores de transação não finitos (`NaN`/`Infinity`) para que dados numéricos corrompidos não contaminem o saldo; foi adicionado teste de regressão. Isso é uma defesa de domínio e não substitui validação de integridade na persistência.
- Validação centralizada e conservadora de e-mail aplicada ao cadastro, login e recuperação de senha, com testes para espaços, `@` duplicado, domínio sem ponto, rótulos inválidos, limites de comprimento e formatos comuns. A confirmação de posse do endereço ainda depende de verificação por e-mail.

## Evidência de validação

- A internacionalização foi alterada diretamente na branch de trabalho; a CI precisa terminar no commit candidato mais recente antes de considerar a compilação verificada.
- A verificação de hashes scrypt rejeita salt/chave derivada fora do formato canônico antes de executar o KDF e captura erros de parsing; há testes para hash excessivamente longo, caracteres inválidos, chave derivada truncada e comparação UTF-8 legada. A CI dos commits recentes ainda precisa confirmar todos os testes.

- GitHub Actions CI #38830607601: sucesso no commit `d0bb609d07b9ee94aec3f75f46fe24a5ff4c7a9f`; instalação, testes, tipagem e build finalizaram com sucesso. Commits posteriores aguardam validação.
- Isso comprova apenas a suíte e os comandos definidos no workflow atual. Não comprova funcionamento visual em navegador, entrega de e-mail real, isolamento de tenant em runtime, recuperação de backup ou cobrança.

## Bloqueios críticos para produção

1. **Persistência:** `server/store.ts` grava JSON local em `data/rotina-magica-db.json`. Não é banco compartilhado gerenciado e não é adequado a múltiplas instâncias.
2. **Isolamento:** regras e testes de domínio existem, mas faltam evidências de testes de integração de todos os endpoints com duas famílias reais e tentativas de acesso cruzado.
3. **Dependências:** não foi encontrado lockfile na raiz da branch; a instalação por intervalos semver não é totalmente reproduzível.
4. **Cobrança:** checkout e webhook foram implementados para homologação, mas ainda não estão validados por CI nem com eventos reais do Stripe em sandbox. É necessário configurar `sk_test_`, `whsec_`, dois Price IDs de teste e URLs, validar o ciclo completo e migrar idempotência/persistência para banco transacional antes de produção.
5. **E-mail:** validar Resend, domínio verificado, entregabilidade, expiração e uso único em ambiente real.
6. **Operação:** ainda falta prova de backup/restauração, monitoramento, alertas, rollback, política de retenção e resposta a incidentes.
7. **Mobile/acessibilidade:** ainda faltam testes visuais e funcionais reais nos breakpoints e dispositivos definidos no roadmap.
8. **LGPD infantil:** revisar consentimento, minimização, retenção, exportação e exclusão de dados com evidência operacional.

## Próxima sequência técnica

1. Criar lockfile e trocar CI para instalação reproduzível.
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


## Atualização técnica — 16/10/2026

- HEAD verificado da branch: `3fc2c73b9665950ed2c0d46c02c14473b81c1cc5` (commit `Harden Stripe checkout readiness and webhook body capture`).
- CI #38895564954 falhou em 3 segundos com `runner_id: 0` e nenhuma etapa reportada; os logs não estão disponíveis (`BlobNotFound`). Isso sugere falha antes da execução do job, mas a causa operacional exata não pôde ser confirmada. Não interpretar como teste de código aprovado ou reprovado.
- Não foram executados testes de checkout/webhook com Stripe Sandbox nesta sessão. Nenhuma chave live foi habilitada e nenhuma cobrança real foi realizada.
