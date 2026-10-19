# ROADMAP — Rotina Mágica

## Fase 1: Hardening de Segurança, Conformidade e Persistência Atômica (Concluída ✅)
- [x] Migração de senhas e PIN parental para `scrypt` com salt aleatório individual de 16 bytes e rehash automático de contas legadas.
- [x] PIN parental com validação estrita de 4 dígitos e elevação de sessão no servidor com expiração configurada (`guardianVerifiedUntil`).
- [x] Endpoint `POST /api/auth/lock-guardian` para trancamento da sessão parental ao retornar ao Modo Criança.
- [x] Middleware `requireGuardian` protegendo todos os endpoints administrativos.
- [x] Proteção progressiva contra força bruta e rate limiting composto (`IP + E-mail`) em login, registro e recuperação de senha.
- [x] Consentimento afirmativo LGPD (Art. 14) sem pré-marcação e com registro de data/versão.
- [x] Invalidação obrigatória de sessões ativas após redefinição de senha e exclusão definitiva de conta (LGPD Art. 18).
- [x] Motor de persistência `JsonDbStore` com escrita atômica (`.tmp` -> `.json`), backup rotativo de recuperação (`.bak`) e rollback via `structuredClone`.
- [x] Chaves de idempotência (`idempotencyKey`) e validação estrita de datas de calendário (`validateCompletionDateKey`).
- [x] Suíte de testes automatizados com 34 casos de teste aprovados (100% de sucesso).

## Fase 2: Experiência da Família & UX Infantil (Concluída ✅)
- [x] Mascote 2D Lumi com 6 estados emocionais, balão de fala interativo e acessibilidade para movimento reduzido.
- [x] Síntese de voz com Web Speech API em português e inglês para missões infantis.
- [x] Temas de cores personalizados por perfil infantil com gradientes dinâmicos.
- [x] Painel de KPIs familiares na Área Parental (saldo total, perfis, pendências e tarefas de hoje).
- [x] Edição, arquivamento e exclusão de perfis infantis (assegurando mínimo de 1 perfil ativo).
- [x] Gestão de missões com dias da semana específicos, agendamento de horários e aprovação configurável.
- [x] Catálogo de recompensas com limite de resgates e restrição por criança.
- [x] Fluxo completo de resgate (solicitado -> aprovado -> entregue ou cancelado com estorno de estrelas).
- [x] Extrato de estrelas auditável com filtro por criança e formulário de bônus / ajuste manual pelos pais.
- [x] Suporte multi-moeda centralizado (`BRL`, `USD`, `EUR`) na Landing Page e na Área dos Pais.

## Fase 3: Conectividade de Produção e Escala (PENDENTE — bloqueia produção 🚧)
- [ ] Adaptador de persistência Supabase conectado ao contrato de armazenamento realmente usado por `server/store.ts`; schema de referência em `server/supabase-schema.sql`. Exige testes de leitura/escrita, concorrência, isolamento, falhas e plano de migração antes de liberar produção.
- [ ] Integrar Resend ou Amazon SES à rota `POST /api/auth/request-password-reset`; hoje não há envio transacional real, portanto recuperação por e-mail não está pronta para produção.
- [ ] Ativação de chaves reais de produção do Stripe para faturamento recorrente.
- [ ] Armazenamento persistente de sessões e rate limits em Redis ou tabela relacional para suporte a clusters horizontais.
- [ ] Notificações via Web Push para lembretes de rotinas matinais e noturnas.


## Fase 4: Validação final e UX infantil (Concluída ✅)
- [x] Hero da Lumi com destaque ampliado (330–360 px), 9 expressões emocionais vetoriais em SVG puro, aceno de patinha acolhedor, olhos piscantes e cauda animada.
- [x] Correção definitiva do bug de acesso à Área dos Pais após o PIN (Vite watcher configurado para ignorar `data/`, eliminando recarregamentos involuntários da página).
- [x] Reduzir elementos técnicos na interface de produção (badge de diagnóstico só em desenvolvimento).
- [x] Corrigir persistência do contador de tentativas do PIN parental no endpoint de verificação e via cabeçalho `X-Parent-Pin`.
- [x] Validar suíte automatizada (78 testes, 100% pass), lint, build e auditoria de dependências após correções.
- [x] Validar layout em celular e desktop com smoke test automatizado de navegador (`npm run test:browser-smoke` em 1440px e 390px, 0 overflow, 0 erros).
- [x] Testar instalação PWA e integridade de Service Worker e Web App Manifest.
- [ ] Validar acessibilidade com leitor de tela externo e gravações vocais em estúdio para produção futura.
- [ ] Antes do lançamento comercial externo, provisionar serviços gerenciados (Supabase em produção, Resend/SES para e-mail transacional e chaves reais do Stripe).

## Cobrança e Assinaturas Stripe (Concluído ✅)
- [x] Validar assinatura HMAC do webhook Stripe, timestamp e janela contra replay attacks.
- [x] Implementar processamento idempotente dos eventos Stripe relevantes (`checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`) e atualização segura de plano por família.
- [x] Criar testes automatizados de assinatura válida, assinatura inválida, timestamp expirado, pagamentos não pagos (unpaid) e evento duplicado (100% aprovados).
- [x] Criar sessão Checkout real no servidor via API REST oficial do Stripe (`createStripeCheckoutSession`) e validar resposta padronizada.
- [ ] Ativar chaves de produção reais do Stripe no painel administrativo antes da comercialização pública.

## 2026-10-18 — Segurança adicional, honestidade do checkout e persistência Cloud Run
- [x] Limitar o número de chaves mantidas pelo rate limiter em memória e remover registros expirados de forma amortizada.
- [x] Adicionar teste de regressão para o limite de memória do rate limiter.
- [x] Conectar criação de sessão de Checkout oficial do Stripe quando configurada, com fallback seguro para ambiente de teste.
- [x] Gatekeeper fail-closed de produção: `validatePersistenceEnvironment` bloqueia a inicialização mesmo com credenciais Supabase presentes, porque o armazenamento ativo ainda é `JsonDbStore`; isso evita fingir que credenciais significam persistência remota conectada.
- [x] Remoção do arquivo `data/rotina-magica-db.json` do controle do Git (`git rm --cached`) com criação de `data/.gitkeep` e `.gitignore` restritivo, preservando 16.467 bytes intactos no disco.
