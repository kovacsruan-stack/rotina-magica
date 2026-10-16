-- =============================================================================
-- ROTINA MÁGICA — ESQUEMA RELACIONAL (POSTGRESQL / SUPABASE)
-- Inclui isolamento multi-tenant por família, integridade referencial e índices
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE families (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  family_name VARCHAR(120) NOT NULL,
  guardian_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  parent_pin_hash TEXT NOT NULL,
  parent_pin_attempts INTEGER NOT NULL DEFAULT 0,
  parent_pin_locked_until TIMESTAMPTZ,
  plan_tier VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'premium')),
  stripe_customer_id VARCHAR(120),
  stripe_subscription_status VARCHAR(30) DEFAULT 'inactive',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE child_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  birth_date DATE,
  photo_data_url TEXT CHECK (photo_data_url IS NULL OR length(photo_data_url) <= 174000), -- Optional; use private object storage at scale.
  avatar_id VARCHAR(30) NOT NULL DEFAULT 'fox',
  theme_color VARCHAR(30) NOT NULL DEFAULT 'amber',
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE missions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id VARCHAR(64) NOT NULL DEFAULT 'all',
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category VARCHAR(60) NOT NULL,
  icon VARCHAR(40) NOT NULL DEFAULT 'sparkles',
  stars_reward INTEGER NOT NULL CHECK (stars_reward > 0 AND stars_reward <= 100),
  days_of_week TEXT[] NOT NULL,
  scheduled_time VARCHAR(5),
  frequency VARCHAR(20) NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly', 'once')),
  requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE mission_completions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  mission_id UUID NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
  child_id UUID NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  date_key CHAR(10) NOT NULL,
  status VARCHAR(25) NOT NULL CHECK (status IN ('pending_approval', 'approved', 'rejected')),
  stars_awarded INTEGER NOT NULL CHECK (stars_awarded >= 0),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  UNIQUE (mission_id, child_id, date_key)
);

CREATE TABLE star_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id UUID NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  type VARCHAR(30) NOT NULL CHECK (type IN ('mission_reward', 'reward_redemption', 'redemption_refund', 'manual_bonus')),
  amount INTEGER NOT NULL,
  description TEXT NOT NULL,
  reference_id VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (type, reference_id)
);

CREATE TABLE rewards (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  authorized_child_id VARCHAR(64) NOT NULL DEFAULT 'all',
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon VARCHAR(40) NOT NULL DEFAULT 'gift',
  cost_stars INTEGER NOT NULL CHECK (cost_stars > 0),
  available BOOLEAN NOT NULL DEFAULT TRUE,
  redemption_limit INTEGER,
  redemptions_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE reward_redemptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  reward_id UUID NOT NULL REFERENCES rewards(id) ON DELETE CASCADE,
  child_id UUID NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  reward_title VARCHAR(160) NOT NULL,
  cost_stars INTEGER NOT NULL CHECK (cost_stars > 0),
  status VARCHAR(20) NOT NULL CHECK (status IN ('requested', 'approved', 'delivered', 'rejected', 'canceled')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  response_note TEXT
);

CREATE TABLE password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  token_hash CHAR(64) NOT NULL UNIQUE,
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices de performance e integridade
CREATE INDEX idx_children_family ON child_profiles(family_id);
CREATE INDEX idx_missions_family ON missions(family_id);
CREATE INDEX idx_completions_family_date ON mission_completions(family_id, date_key);
CREATE INDEX idx_transactions_family_child ON star_transactions(family_id, child_id);
CREATE INDEX idx_redemptions_family ON reward_redemptions(family_id);
CREATE INDEX idx_password_resets ON password_reset_tokens(token_hash, used);

-- =============================================================================
-- POLÍTICAS DE ROW-LEVEL SECURITY (RLS) — ISOLAMENTO MULTI-TENANT ESTRITO
-- Garante que cada família acesse exclusivamente seus próprios registros
-- =============================================================================

ALTER TABLE families ENABLE ROW LEVEL SECURITY;
ALTER TABLE child_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mission_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE star_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_reset_tokens ENABLE ROW LEVEL SECURITY;

-- 1. Famílias: usuário autenticado só visualiza e edita a própria família
CREATE POLICY "RLS_families_tenant_isolation" ON families
  FOR ALL
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- 2. Perfis Infantis
CREATE POLICY "RLS_child_profiles_tenant_isolation" ON child_profiles
  FOR ALL
  USING (family_id = auth.uid())
  WITH CHECK (family_id = auth.uid());

-- 3. Missões
CREATE POLICY "RLS_missions_tenant_isolation" ON missions
  FOR ALL
  USING (family_id = auth.uid())
  WITH CHECK (family_id = auth.uid());

-- 4. Conclusões de Missões
CREATE POLICY "RLS_completions_tenant_isolation" ON mission_completions
  FOR ALL
  USING (family_id = auth.uid())
  WITH CHECK (family_id = auth.uid());

-- 5. Transações de Estrelas (Auditáveis e Imutáveis para update/delete direto)
CREATE POLICY "RLS_transactions_tenant_select" ON star_transactions
  FOR SELECT
  USING (family_id = auth.uid());

CREATE POLICY "RLS_transactions_tenant_insert" ON star_transactions
  FOR INSERT
  WITH CHECK (family_id = auth.uid());

-- 6. Catálogo de Recompensas
CREATE POLICY "RLS_rewards_tenant_isolation" ON rewards
  FOR ALL
  USING (family_id = auth.uid())
  WITH CHECK (family_id = auth.uid());

-- 7. Resgates de Recompensas
CREATE POLICY "RLS_redemptions_tenant_isolation" ON reward_redemptions
  FOR ALL
  USING (family_id = auth.uid())
  WITH CHECK (family_id = auth.uid());

-- 8. Tokens de Recuperação de Senha
CREATE POLICY "RLS_password_resets_tenant_isolation" ON password_reset_tokens
  FOR ALL
  USING (family_id = auth.uid());

