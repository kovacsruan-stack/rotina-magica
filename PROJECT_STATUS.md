# Status do Projeto — Rotina Mágica

**Atualização:** 15 de outubro de 2026

## Estado geral

- Migração do projeto para o repositório principal em andamento na branch `migration/full-project-from-google-studio`.
- PR #1 permanece em rascunho e não deve ser mesclada antes das validações finais.
- Funcionalidades centrais de rotina infantil, painel dos responsáveis, missões, estrelas, recompensas, cadastro e autenticação estão presentes no código.
- Estimativa de progresso é técnica e qualitativa; não é uma métrica automatizada de cobertura nem certificação de prontidão para produção.

## Alterações recentes de segurança e operação

- Copiados `server/store.ts` e `src/domain/audit_security.test.ts` que faltavam na migração.
- Sessão demonstrativa compartilhada não inicia automaticamente e exige ativação explícita em ambiente de desenvolvimento.
- Novas instalações não recebem dados de demonstração por padrão; arquivo de dados inválido interrompe a inicialização para evitar sobrescrita destrutiva.
- Contas legadas sem PIN conhecido são marcadas para redefinição autenticada, sem PIN padrão `0000`.
- Corrigida a persistência das tentativas incorretas de PIN, que antes eram revertidas junto com a transação.
- Recuperação por e-mail implementada via Resend quando `RESEND_API_KEY` e `EMAIL_FROM` estão configurados; sem configuração, o endpoint informa indisponibilidade em vez de alegar envio.
- Rate limiting adicionado a cadastro e solicitações de recuperação.
- Checkout e webhook Stripe permanecem desativados até implementação de checkout real, assinatura criptográfica e idempotência.
- Adicionados cabeçalhos de segurança, CSP em produção e resposta JSON 404 para rotas API inexistentes.
- CI configurado para testes, verificação TypeScript e build; dependência `esbuild` alinhada ao peer dependency do Vite 8.
- Arquivo `.env.example` documenta variáveis sem credenciais reais e mantém demonstração desativada por padrão.

## Validação automatizada

- A execução do GitHub Actions no commit `bbda345a43be430cbde98fa1631458ab88336126` concluiu com sucesso: instalação, `npm test`, `npm run lint` e `npm run build`.
- Alterações posteriores foram enviadas e estão aguardando uma nova execução completa da CI. O sucesso do commit anterior não valida automaticamente os commits seguintes.
- Ainda não foram executados testes de API ponta a ponta, isolamento entre famílias em runtime, testes visuais em navegador ou testes de recuperação real por e-mail em ambiente configurado.

## Bloqueios para lançamento comercial

1. Confirmar que a CI mais recente passa e corrigir eventuais regressões.
2. Migrar persistência JSON para PostgreSQL/Supabase de verdade, com migrações, transações, estratégia de autenticação alinhada e RLS testada.
3. Validar autorização e isolamento entre famílias em todos os endpoints.
4. Concluir checkout e webhooks Stripe reais antes de habilitar cobrança.
5. Testar recuperação por e-mail com domínio verificado e fluxo de token completo.
6. Rever armazenamento de sessão no navegador, backups e restauração, monitoramento e política de retenção/exclusão de dados infantis.
7. Validar responsividade, acessibilidade e navegação por teclado em larguras 320, 360, 390, 430, 768, 1024 e 1440 px.
8. Adicionar testes de integração e uma estratégia de instalação reproduzível com lockfile revisado.

## Regra de liberação

Não marcar o produto como pronto para produção nem mesclar a PR até a CI mais recente estar verde, os bloqueios críticos acima serem resolvidos e a revisão manual ser concluída.
