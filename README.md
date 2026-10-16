# Rotina Mágica

Aplicação SaaS para organização lúdica e positiva de rotinas infantis com missões, estrelas auditáveis, recompensas e acompanhamento dos responsáveis.

## Stack

- Frontend: React 19, TypeScript, Vite, Tailwind CSS v4 e Lucide.
- Backend: Express em `server.ts`, com API em `/api/*`.
- Regras de negócio e segurança: `src/domain/`.
- Testes: Node.js test runner.

## Rodar localmente

```bash
npm install
cp .env.example .env
npm test
npm run lint
npm run build
npm run dev
```

O servidor de desenvolvimento inicia na porta 3000 por padrão. Configure as variáveis em `.env` conforme o ambiente. Nunca adicione segredos reais ou bancos de dados locais ao Git.

A demonstração compartilhada fica desativada por padrão. Para habilitá-la apenas em desenvolvimento local, configure **ambas** as variáveis `ENABLE_DEMO_MODE=true` e `VITE_ENABLE_DEMO=true`; não habilite isso em produção. Em ambiente sem banco existente, o backend inicia com coleções vazias, exceto quando a demonstração foi explicitamente habilitada no modo development.

## Persistência e produção

O store atual de desenvolvimento grava dados em `data/rotina-magica-db.json`. Esse arquivo é local, não deve ser versionado e não substitui banco persistente gerenciado para produção. `db/schema.sql` e `db/RLS_SECURITY_ARCHITECTURE.md` são materiais de arquitetura; a integração de runtime com PostgreSQL/Supabase e os testes de RLS precisam ser validados separadamente antes do uso comercial. O plano de implementação, incluindo migração de IDs legados, transações, deduplicação de webhooks, RLS e rollback, está em [docs/POSTGRESQL_MIGRATION_PLAN.md](./docs/POSTGRESQL_MIGRATION_PLAN.md).

## Planos

- Gratuito: até 1 perfil infantil ativo e 10 missões ativas.
- Família Premium: Brasil R$ 14,90/mês ou R$ 119,90/ano; Europa € 4,99/mês ou € 39,99/ano; EUA/Canadá US$ 4,99/mês ou US$ 39,99/ano. Os catálogos de teste e live foram criados e estão documentados em [docs/STRIPE_ENVIRONMENT_MATRIX.md](./docs/STRIPE_ENVIRONMENT_MATRIX.md). Os Price IDs live existem, mas o runtime ainda bloqueia chaves live; nenhuma cobrança real deve ser habilitada antes da revisão de produção.

A cobrança Stripe e o webhook permanecem pendentes até configurar os segredos de teste no ambiente de homologação e validar o fluxo ponta a ponta. O passo a passo de homologação está em [docs/STRIPE_SANDBOX_CHECKLIST.md](./docs/STRIPE_SANDBOX_CHECKLIST.md). A página usa `/api/region` para ler o país informado por cabeçalhos confiáveis do provedor de hospedagem; sem geolocalização confiável, os preços usam o fallback BRL para manter a cobrança consistente e o idioma inicial segue o idioma do navegador. A recuperação de senha por e-mail usa Resend quando `RESEND_API_KEY` e `EMAIL_FROM` estão configurados; sem eles, o endpoint falha de forma explícita em vez de afirmar que enviou um e-mail. O modo de token visível é permitido somente em development com `ENABLE_DEV_RESET_TOKENS=true`.

## Status e liberação

Consulte [PROJECT_STATUS.md](./PROJECT_STATUS.md) para evidências de CI, limitações conhecidas e bloqueios de produção, e [ROADMAP.md](./ROADMAP.md) para a sequência de entrega. A CI verde valida apenas os comandos automatizados definidos; não significa homologação para produção. O runtime ainda usa JSON local e o Stripe permanece sem homologação ponta a ponta.

## Repositório

Este é o repositório principal de desenvolvimento do Rotina Mágica. Alterações devem ser feitas em branches e revisadas por pull request antes de integrar à `main`.
