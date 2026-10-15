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

## Persistência e produção

O store atual de desenvolvimento grava dados em `data/rotina-magica-db.json`. Esse arquivo é local, não deve ser versionado e não substitui banco persistente gerenciado para produção. `db/schema.sql` e `db/RLS_SECURITY_ARCHITECTURE.md` são materiais de arquitetura; a integração de runtime com PostgreSQL/Supabase e os testes de RLS precisam ser validados separadamente antes do uso comercial.

## Planos

- Gratuito: até 1 perfil infantil ativo e 10 missões ativas.
- Família Premium: R$ 14,90/mês ou R$ 119,90/ano.

A cobrança Stripe e o envio real de recuperação por e-mail dependem de configuração e validação das integrações no ambiente de produção.

## Repositório

Este é o repositório principal de desenvolvimento do Rotina Mágica. Alterações devem ser feitas em branches e revisadas por pull request antes de integrar à `main`.
