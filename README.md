# Rotina Mágica

Aplicação SaaS para organização lúdica e positiva de rotinas infantis com missões, estrelas auditáveis, recompensas e acompanhamento seguro pelos responsáveis.

---

## 1. Arquitetura Técnica e Segurança

- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + Lucide Icons.
- **Backend / API**: Servidor Express em `server.ts` servindo a API `/api/*` e integrado ao Vite.
- **Segurança e Criptografia (P0)**:
  - **Senhas**: Hashes derivados usando `scrypt` com salt aleatório criptográfico independente por conta (`scrypt$salt$derivedHex`). Suporta migração transparente de contas legadas com salt fixo no primeiro login.
  - **PIN Parental**: Hash criptográfico armazenado no servidor com limitação progressiva contra força bruta (5 tentativas máximas antes de bloqueio temporário).
  - **Recuperação de Senha**: Fluxo seguro via token aleatório de uso único com expiração de 15 minutos, armazenado em hash SHA-256 e sem vazamento de existência de e-mail.
  - **Isolamento Multi-Tenant**: Validação estrita de sessão (`requireAuth`) por token Bearer com restrição de todas as entidades pelo `familyId` autenticado.
- **Banco de Dados e Persistência**:
  - **Ambiente Local**: Store transacional serializado em `server/store.ts` (`data/rotina-magica-db.json`) com fila assíncrona contra concorrência.
  - **Produção (PostgreSQL / Supabase)**: Esquema relacional pronto com chaves estrangeiras, `ON DELETE CASCADE` e índices em `db/schema.sql`.

---

## 2. Regras de Negócio e Monetização

- **Plano Gratuito**: Até 1 perfil infantil ativo e até 10 missões ativas (validadas no backend).
- **Plano Família Premium**: R$ 14,90/mês ou R$ 119,90/ano para até 10 crianças e 100 missões.
- **Stripe**: Endpoint de checkout preparado em `/api/billing/checkout-session` e webhook assinado com verificação em `/api/billing/webhook`. Sem simulação de aprovações falsas quando as credenciais não estiverem configuradas.

---

## 3. Comandos e Testes

```bash
# Executar testes unitários e de segurança
npm test

# Verificação de tipos
npm run lint

# Execução em desenvolvimento
npm run dev

# Build de produção
npm run build
```
