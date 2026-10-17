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

## Fase 3: Conectividade de Produção e Escala (Próximos Passos 🚀)
- [ ] Conexão direta com PostgreSQL/Supabase em produção utilizando o esquema e políticas RLS de `db/schema.sql`.
- [ ] Integração com provedor transacional de e-mail (Resend ou Amazon SES) para envio real de links temporários de recuperação de senha.
- [ ] Ativação de chaves reais de produção do Stripe para faturamento recorrente.
- [ ] Armazenamento persistente de sessões e rate limits em Redis ou tabela relacional para suporte a clusters horizontais.
- [ ] Notificações via Web Push para lembretes de rotinas matinais e noturnas.
