# Status do Projeto — Rotina Mágica

**Atualização:** 15 de outubro de 2026

## Estado geral

- Migração para o repositório principal segue isolada em `migration/full-project-from-google-studio`.
- PR #1 permanece em rascunho; não mesclar antes de concluir validação e revisão.
- O código já contém a experiência dos responsáveis e crianças, cadastro/login, missões, estrelas, recompensas, resgates, exportação e exclusão de conta.
- A porcentagem de conclusão deve ser tratada como estimativa técnica, não como cobertura de testes nem certificação de prontidão.

## Alterações realizadas nesta rodada

- Recuperados `server/store.ts` e `src/domain/audit_security.test.ts`, ausentes na migração.
- Removida a sessão de demonstração automática. A demonstração compartilhada exige flags explícitas e só pode ser usada em desenvolvimento.
- Instalação nova não recebe dados demonstrativos por padrão. Arquivo JSON inválido interrompe a inicialização em vez de sobrescrever dados.
- Contas legadas sem PIN passam a exigir redefinição autenticada, sem PIN padrão `0000`; o painel explica o procedimento.
- Corrigido o bug que revertia a contagem de tentativas erradas do PIN quando a transação lançava erro.
- Adicionado rate limiting para cadastro e solicitações de recuperação de senha.
- Recuperação por e-mail implementada com Resend, timeout de 10 segundos e configuração explícita; sem provedor configurado, o endpoint informa indisponibilidade.
- Token de reset só é retornado em desenvolvimento quando `ENABLE_DEV_RESET_TOKENS=true`.
- Checkout e webhook Stripe desativados até integração real, validação criptográfica e idempotência.
- Adicionados cabeçalhos de segurança, CSP/HSTS em produção e JSON 404 para rotas API inexistentes.
- Rate limiter agora faz limpeza periódica de entradas expiradas e limita o mapa a 10.000 chaves para reduzir risco de consumo ilimitado de memória por identificadores únicos.
- Acrescentados testes para o limite de chaves do rate limiter e rejeição de hashes scrypt malformados.
- Corrigido fallback SPA para Express 4 e carregamento de variáveis com `dotenv/config`.
- Datas de operação padronizadas para `America/Sao_Paulo`; o backend rejeita datas de conclusão passadas/futuras enviadas pelo cliente para impedir repetição de estrelas.
- Alinhada dependência `esbuild` ao peer dependency de Vite 8.
- Criado workflow de CI para testes de domínio/segurança, TypeScript e build.
- Atualizados `.env.example`, README e este documento para refletir as limitações reais.

## Validação automatizada

- GitHub Actions concluiu com sucesso instalação, `npm test`, `npm run lint` e `npm run build` no commit atual auditado `b3044631e36620ace0cfc48672dc4dc459f4bc6f` (execução #62). Resultado consultado diretamente no job `validate`; todas as etapas terminaram com sucesso.
- A CI cobre testes de domínio/segurança, tipagem e build, mas não substitui testes de API ponta a ponta, isolamento multi-tenant em runtime, testes visuais em navegador, recuperação por e-mail com credenciais reais ou restauração de backup.

## Pendências bloqueadoras para produção

1. Confirmar CI verde no commit candidato final; a execução das novas alterações de rate limiter ainda precisa concluir.
2. Migrar a persistência JSON para PostgreSQL/Supabase de verdade, com migrações, transações e estratégia de autenticação alinhada às políticas RLS.
3. Testar isolamento entre famílias e autorização em todos os endpoints.
4. Implementar checkout e webhook Stripe reais antes de cobrar clientes.
5. Validar o fluxo de recuperação por e-mail com domínio verificado.
6. Revisar sessão em `localStorage`, proteção contra XSS, backups/restauração, monitoramento e resposta a incidentes.
7. Testar responsividade e acessibilidade em 320, 360, 390, 430, 768, 1024 e 1440 px.
8. Gerar e revisar lockfile de dependências para instalações reproduzíveis.
9. Revisar consentimento, retenção, exportação e exclusão de dados infantis sob a LGPD.

## Regra de liberação

Não marcar o produto como pronto para produção nem mesclar a PR até a CI mais recente estar verde, os bloqueios críticos serem resolvidos e a revisão manual ser concluída.
