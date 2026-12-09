# Auditoria Full Stack — Rotina Mágica
**Data:** 21/10/2026  
**Escopo:** cópia local `D:\GitHub\rotina-magica-apk-sentinel`, API publicada no Render, projeto Supabase Rotina Mágica, CI/CD GitHub Actions e configuração Android.  
**Tipo:** auditoria somente leitura dos ambientes externos; nenhuma escrita foi feita no banco de produção, nenhum deploy, commit ou push foi iniciado.

## Resumo executivo

O app apresenta uma base funcional com autenticação, controles parentais, regras de negócio, API, integração de voz e fluxos de cobrança implementados. A validação local confirmou **106 testes aprovados**, TypeScript/lint aprovado, build web aprovado, auditoria npm sem vulnerabilidades e smoke test Chromium aprovado em desktop e mobile. A API publicada respondeu HTTP 200 nos seis endpoints públicos verificados.

**Não considerar o sistema pronto para lançamento comercial ainda.** Os maiores riscos estão na estratégia de persistência baseada em um snapshot JSONB único, divergência entre histórico de migrações e arquivos locais, conflitos de escrita distribuídos sem retry automático, e ausência de homologação ponta a ponta dos serviços externos e do release Android.

## Validação executada

| Verificação | Resultado |
|---|---|
| `npm test` | 106 aprovados, 0 falhas |
| `npm run lint` | Aprovado |
| `npm run build` | Aprovado; aviso de bundle principal de 560,13 kB |
| `npm audit --audit-level=high` | 0 vulnerabilidades reportadas |
| `git diff --check` | Aprovado |
| Browser smoke do build de produção local | Desktop 1440×900 e mobile 390×844 aprovados; sem overflow horizontal ou erros de navegador |
| API Render | `/health`, `/api/health`, `/api/region`, `/manifest.webmanifest`, `/sw.js` e `/`: HTTP 200 |
| Supabase | Projeto ativo; tabela de snapshot contém 1 linha; 12 tabelas no schema `rotina_magica` |
| Supabase Security Advisor | Sem alertas |
| Supabase Performance Advisor | 4 FKs sem índice cobridor e 15 índices reportados como não utilizados |
| Android | APK debug local encontrado (5.747.572 bytes); não equivale a release assinado ou publicação na Play Store |

## Achados priorizados

### P1 — Persistência Supabase usa um snapshot global JSONB

**Evidência:** o runtime usa `public.rotina_magica_app_state` (uma única linha com `id=1`, `revision` e `data` JSONB). As 11 tabelas normalizadas do schema `rotina_magica` existem, têm RLS e políticas, mas aparecem sem dados; não são o armazenamento efetivamente usado pelas rotas atuais.

**Impacto:** cada transação regrava o estado completo de todas as famílias, sessões, tokens, missões, recompensas e eventos. Isso aumenta o custo de escrita, a contenção entre usuários e o risco operacional conforme o volume cresce. O isolamento entre famílias continua dependendo das regras da aplicação, não de linhas isoladas por tenant no snapshot.

**Recomendação:** manter o snapshot apenas como etapa transitória e planejar migração transacional para tabelas normalizadas, com chaves estrangeiras, índices, políticas por tenant e validação de integridade. Criar backup/exportação verificável e plano de rollback antes da migração. Não converter para tabelas normalizadas sem mapeamento e ensaio com cópia dos dados.

### P1 — Divergência no versionamento das migrações

**Evidência:** o histórico remoto registra quatro migrações (`rotina_magica_initial_schema`, `add_app_state_snapshot_store`, `add_public_snapshot_store_for_backend` e `secure_public_snapshot_store_grants`), enquanto a cópia local contém somente `20261020220658_secure_public_snapshot_store_grants.sql`.

**Impacto:** ambientes novos não podem ser reproduzidos com segurança apenas a partir das migrações versionadas disponíveis; revisão e recuperação de ambiente ficam incompletas.

**Recomendação:** recuperar e versionar as três migrações anteriores a partir de fonte confiável, comparar o SQL com o estado real do banco e documentar a ordem. Não reaplicar DDL de forma cega no projeto ativo.

### P1 — Conflito de concorrência causa falha da operação sem retry

**Evidência:** o adaptador usa compare-and-swap por `revision`, o que impede sobrescrita silenciosa entre instâncias. Quando uma atualização condicional não altera linha, o store recarrega o estado remoto e rejeita a transação.

**Impacto:** a integridade é melhor protegida contra lost updates, mas uma ação válida do usuário pode falhar durante escritas simultâneas; não há repetição automática da operação de negócio, que pode retornar erro ao cliente.

**Recomendação:** definir um contrato explícito de conflito recuperável, revisar se o callback transacional é seguro para repetição e implementar retry limitado com backoff apenas após garantir idempotência. Acrescentar teste de duas instâncias concorrentes, conflitos repetidos e ausência de duplicação de estrelas/resgates. Não repetir cegamente operações externas, como chamadas Stripe.

### P1 — Serviços externos ainda precisam de homologação ponta a ponta

**Evidência:** testes locais cobrem as funções de Resend e Stripe com respostas simuladas. A auditoria não executou cadastro real com envio de e-mail, reset com link real, checkout de sandbox, renovação/cancelamento real ou replay de webhook no ambiente externo.

**Impacto:** testes unitários verdes não provam que domínio remetente, variáveis de produção, Price IDs, webhooks e atualização de plano estejam corretos em conjunto.

**Recomendação:** criar checklist de homologação isolada usando contas de teste, confirmar variáveis presentes sem imprimir seus valores, testar e-mail e Stripe em sandbox e registrar os resultados. Não ativar cobrança live nem enviar e-mails a usuários sem aprovação e validação explícitas.

### P2 — CI e workflow de APK ainda exigem confirmação remota

**Evidência:** os workflows locais cobrem lint, testes, auditoria, build e smoke test, mas esta auditoria não confirmou uma execução GitHub Actions verde para o HEAD local atual. Há APK debug gerado localmente; isso não confirma artefato remoto, instalação em dispositivos ou release assinado.

**Impacto:** o estado da branch e o artefato efetivamente distribuível podem divergir da validação local.

**Recomendação:** executar CI no commit candidato e confirmar o artefato APK no workflow. Testar instalação, navegação, login, persistência, voz, retomada após suspensão e conectividade em dispositivo físico. Manter APK debug identificado como teste; configurar assinatura/release e política de privacidade antes de distribuição comercial.

### P2 — Índices do schema normalizado

**Evidência:** o advisor reporta quatro chaves estrangeiras sem índice cobridor: `mission_completions.mission_id`, `reward_redemptions.child_id`, `reward_redemptions.reward_id` e `star_transactions.child_id`. Também reporta 15 índices ainda não utilizados.

**Impacto:** consultas e operações de exclusão/atualização referencial podem ficar mais caras com o crescimento. Índices não utilizados podem ser legítimos em um banco recém-criado; não devem ser removidos sem tráfego representativo.

**Recomendação:** adicionar índices nas FKs após revisar nomes, índices existentes e plano de consulta; reavaliar índices não utilizados após carga real e janela suficiente de observação. O advisory é informativo, não prova lentidão atual.

### P2 — Bundle frontend grande

**Evidência:** o build gera bundle principal JavaScript de 560,13 kB minificado (149,61 kB gzip), acima do limite de aviso de 500 kB do Vite.

**Impacto:** carregamento inicial pode ser mais lento em celulares ou redes fracas.

**Recomendação:** medir com orçamento de performance e dividir rotas/modais de carregamento raro via importação dinâmica. Confirmar que o split não afeta os fluxos parentais, a loja da Lumi nem o modo offline.

## Pontos positivos observados

- Controles de autorização parental e testes de isolamento contra IDOR presentes.
- Segredos de Supabase permanecem no servidor; grants do snapshot não são concedidos a `anon` ou `authenticated` no levantamento SQL.
- Security Advisor do Supabase sem lints.
- API publicada e recursos estáticos responderam com sucesso na verificação.
- Smoke test Chromium passou em desktop e mobile.
- O adaptador de persistência possui testes para rollback, dados antigos e conflito de revisão.
- O repositório local permanece sem commit/push/deploy nesta auditoria.

## Plano de ação recomendado

1. **Antes de qualquer lançamento:** validar ambiente de produção e backups; homologar reset por e-mail e Stripe sandbox; executar CI verde no commit candidato.
2. **Antes de escalar usuários:** fechar a estratégia de concorrência/idempotência e preparar migrações versionadas reproduzíveis.
3. **Antes de distribuir APK:** validar instalação em aparelho físico e fluxos conectados; confirmar o artefato do workflow e preparar assinatura de release.
4. **Melhoria incremental:** reduzir o bundle e observar os índices com métricas de uso real.

## Limites desta auditoria

Esta rodada não realizou teste de penetração externo, não tentou explorar contas reais, não executou checkout real, não inspecionou nem exibiu segredos, não alterou banco de produção e não aplicou migrações. Os resultados de runtime são verificações técnicas pontuais e não substituem avaliação jurídica de LGPD, testes de acessibilidade ou homologação com usuários.
