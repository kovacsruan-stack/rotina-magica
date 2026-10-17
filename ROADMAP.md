# ROADMAP — Rotina Mágica

## Fase 1: Hardening de Segurança e Conformidade (Concluída ✅)
- [x] Migração de senhas para `scrypt` com salt aleatório e rehash automático de contas legadas.
- [x] PIN parental com hash seguro, validação estrita de 4 dígitos e remoção de valores pré-definidos (`1234`).
- [x] Proteção progressiva contra força bruta no PIN parental.
- [x] Rate limiting composto (`IP + E-mail`) para evitar travamentos maliciosos de contas legítimas.
- [x] Consentimento afirmativo LGPD (Art. 14) sem pré-marcação (`defaultChecked` removido) e registro de auditoria.
- [x] Padronização da política de senhas (mínimo 8 caracteres, números e símbolos) em cadastro e recuperação.
- [x] Invalidação obrigatória de sessões ativas após redefinição de senha.
- [x] Sanitização de entradas em missões, perfis infantis e recompensas para mitigar XSS.
- [x] Suíte de testes automatizados com 21 casos de teste aprovados.

## Fase 2: Conectividade de Produção e Infraestrutura (Próxima Prioridade 🚀)
- [ ] Conexão direta com PostgreSQL/Supabase em produção utilizando o esquema e políticas RLS de `db/schema.sql`.
- [ ] Integração com provedor transacional de e-mail (Resend ou Amazon SES) para envio real de links temporários de recuperação de senha.
- [ ] Ativação de chaves de produção do Stripe para assinaturas do Plano Família Premium.
- [ ] Armazenamento persistente de sessões e rate limits em Redis ou tabela relacional para suporte a clusters com múltiplas réplicas.

## Fase 3: Recursos Avançados e Experiência do Usuário (Planejado 📋)
- [ ] Notificações via Web Push para lembretes de rotinas matinais e noturnas.
- [ ] Relatórios semanais de evolução e engajamento da rotina para pais no Plano Premium.
- [ ] Modo offline com sincronização em segundo plano via Service Worker (PWA).
- [ ] Exportação de relatórios em PDF para acompanhamento pedagógico e familiar.
