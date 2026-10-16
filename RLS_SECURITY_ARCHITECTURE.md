# Arquitetura de Isolamento Multi-Tenant e Row-Level Security (RLS)
## Rotina Mágica — SaaS Comercial

### 1. Visão Geral das 8 Tabelas
O modelo relacional do Rotina Mágica foi projetado para isolamento estrito por família (`family_id`). As 8 tabelas do banco de dados são:

| Tabela | Identificador de Tenant | Função e Restrições |
| :--- | :--- | :--- |
| `families` | `id` | Conta familiar, responsáveis, plano e credenciais em hash |
| `child_profiles` | `family_id` | Perfis infantis vinculados à família (ON DELETE CASCADE) |
| `missions` | `family_id` | Rotinas e hábitos familiares com agendamento e estrelas |
| `mission_completions` | `family_id` | Histórico de conclusões diárias, status de aprovação e estrelas |
| `star_transactions` | `family_id` | Ledger contábil auditável e imutável de estrelas |
| `rewards` | `family_id` | Catálogo de recompensas personalizadas da família |
| `reward_redemptions` | `family_id` | Solicitações e entregas de recompensas |
| `password_reset_tokens` | `family_id` | Tokens efêmeros de redefinição de senha com hash sha256 |

---

### 2. Transmissão da Identidade Autenticada da Família ao PostgreSQL / Supabase

A identidade da família (`family_id`) é autenticada no backend via bearer token ou sessão. Para que o PostgreSQL aplique as políticas de RLS, a identidade deve ser transmitida de acordo com a estratégia de conexão:

#### Cenário A: Supabase Client com JWT de Usuário (GoTrue)
- Quando as requisições passam pelo gateway do Supabase com o JWT no header `Authorization: Bearer <jwt>`, o Supabase injeta automaticamente a claim no contexto da conexão.
- A função nativa `auth.uid()` retorna o UUID da família autenticada correspondente ao campo `sub` do token JWT.
- As políticas `USING (family_id = auth.uid())` são avaliadas diretamente pelo motor do PostgreSQL.

#### Cenário B: Backend Node.js / Express com Connection Pooling (Pool pg / Prisma / Drizzle)
- Conexões em pool reutilizam conexões físicas do PostgreSQL para múltiplas requisições de famílias distintas.
- Por padrão, uma conexão de pool com usuário `postgres` ou `service_role` **bypassa** o RLS ou não possui `auth.uid()` definido.
- Para aplicar RLS com pool de conexões sem passar pelo gateway GoTrue, utiliza-se uma variável de sessão de transação:
  ```sql
  BEGIN;
  SELECT set_config('app.current_family_id', $1, true);
  -- Queries executam com segurança:
  SELECT * FROM missions WHERE family_id = current_setting('app.current_family_id', true)::uuid;
  COMMIT;
  ```
- **Dupla Camada de Defesa:** O backend Express (`server.ts`) implementa isolamento obrigatório na camada de aplicação: todas as consultas filtram expressamente por `req.familyId`, e validações cruzadas impedem manipulação de IDs pertencentes a terceiros.

---

### 3. Exceções e Casos Especiais de RLS

1. **Tokens de Recuperação de Senha (`password_reset_tokens`)**:
   - Um usuário solicitando recuperação de senha **não está autenticado** (`auth.uid() IS NULL`).
   - Portanto, a rota pública `/api/auth/request-password-reset` deve executar a criação do token via função com privilégio `SECURITY DEFINER` ou conexão de serviço com escopo restrito.
   - A leitura e validação do token na redefinição ocorre comparando o `token_hash` indexado sem expor dados de outras famílias.

2. **Transações de Estrelas (`star_transactions`)**:
   - Políticas implementadas:
     - `SELECT`: Permitido para a própria família (`family_id = auth.uid()`).
     - `INSERT`: Permitido para a própria família (`WITH CHECK (family_id = auth.uid())`).
     - `UPDATE` e `DELETE`: **Bloqueados** (não existem políticas). Transações de saldo são um livro-razão imutável. Correções ocorrem exclusivamente por novas transações de compensação (`redemption_refund`, `manual_bonus`).

---

### 4. Testes de Regressão Automatizados
Os testes de isolamento multi-tenant foram automatizados em `src/domain/audit_security.test.ts` e `src/domain/rules.test.ts`, validando:
- Isolamento contábil de saldos entre famílias distintas com o mesmo ID infantil.
- Rejeição de resgates de recompensas pertencentes a outra família.
- Proteção contra concorrência e duplicidade de estrelas na mesma data.
