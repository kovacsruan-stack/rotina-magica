# Roadmap — Rotina Mágica

## Fase 1: Migração e integridade do repositório
- [x] Definir `rotina-magica` como repositório principal de destino.
- [x] Criar branch isolada para migração sem sobrescrever `main`.
- [x] Transferir os principais componentes de interface e primeira passada responsiva.
- [ ] Conferir a lista completa dos arquivos importados e corrigir caminhos.
- [ ] Abrir PR após todos os arquivos essenciais estarem presentes.

## Fase 2: Experiência mobile
- [ ] Validar breakpoints 320, 360, 375/390, 430, 768, 1024 e 1440 px.
- [ ] Ajustar navegação, formulários, cartões, modais e teclado virtual.
- [ ] Validar acessibilidade, foco, contraste e movimento reduzido.
- [ ] Executar testes de regressão visual e funcional.

## Fase 3: Segurança e qualidade
- [ ] Executar `npm test`, `npm run lint` e `npm run build` no destino.
- [ ] Revisar autenticação, sessão, recuperação de senha e limites de requisição.
- [ ] Garantir que dados locais, credenciais e tokens não sejam versionados.
- [ ] Adicionar CI para testes, lint e build em pull requests.

## Fase 4: Produção
- [ ] Integrar runtime com PostgreSQL/Supabase e provar isolamento RLS com testes entre famílias.
- [ ] Configurar provedor transacional de e-mail e validar links de recuperação.
- [ ] Implementar e testar webhook Stripe com validação real da assinatura.
- [ ] Definir observabilidade, backup, recuperação e política de privacidade.

## Fase 5: Recursos avançados
- [ ] Notificações Web Push para lembretes de rotina.
- [ ] Relatórios semanais por criança no Premium.
- [ ] PWA/offline com sincronização.
- [ ] Exportação de relatórios em PDF.
