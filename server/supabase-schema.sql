-- ============================================================================
-- ROTINA MÁGICA — SCHEMA DEDICADO SUPABASE / POSTGRESQL (MIGRAÇÃO VERSIONADA)
-- Projeto: Rotina Mágica
-- Schema: rotina_magica
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS rotina_magica;

-- 1. TABELA DE FAMÍLIAS (CONTA PRINCIPAL / TENANT)
CREATE TABLE IF NOT EXISTS rotina_magica.families (
    id VARCHAR(64) PRIMARY KEY,
    family_name VARCHAR(100) NOT NULL,
    guardian_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    parent_pin_hash TEXT NOT NULL,
    parent_pin_salt TEXT,
    parent_pin_attempts INTEGER NOT NULL DEFAULT 0,
    parent_pin_locked_until TIMESTAMPTZ,
    plan_tier VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'premium')),
    stripe_subscription_status VARCHAR(30) NOT NULL DEFAULT 'inactive' CHECK (stripe_subscription_status IN ('active', 'inactive', 'past_due', 'trialing', 'canceled')),
    lgpd_consented BOOLEAN NOT NULL DEFAULT FALSE,
    lgpd_consented_at TIMESTAMPTZ,
    lgpd_notice_version VARCHAR(30),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. SESSÕES AUTENTICADAS (COM ELEVAÇÃO GUARDIAN)
CREATE TABLE IF NOT EXISTS rotina_magica.sessions (
    token VARCHAR(128) PRIMARY KEY,
    family_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.families(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    guardian_verified_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_family_id ON rotina_magica.sessions(family_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON rotina_magica.sessions(expires_at);

-- 3. TOKENS DE RECUPERAÇÃO DE SENHA (HASH SHA-256)
CREATE TABLE IF NOT EXISTS rotina_magica.password_reset_tokens (
    token_hash VARCHAR(128) PRIMARY KEY,
    family_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.families(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pw_reset_family ON rotina_magica.password_reset_tokens(family_id);

-- 4. CRIANÇAS (PERFIS INFANTIS)
CREATE TABLE IF NOT EXISTS rotina_magica.children (
    id VARCHAR(64) PRIMARY KEY,
    family_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.families(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    age SMALLINT CHECK (age >= 1 AND age <= 18),
    birth_date DATE,
    avatar_id VARCHAR(32) NOT NULL DEFAULT 'fox',
    photo_url TEXT,
    theme_color VARCHAR(32) NOT NULL DEFAULT 'amber',
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_children_family_id ON rotina_magica.children(family_id);

-- 5. MISSÕES (TAREFAS DIÁRIAS / SEMANAIS)
CREATE TABLE IF NOT EXISTS rotina_magica.missions (
    id VARCHAR(64) PRIMARY KEY,
    family_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.families(id) ON DELETE CASCADE,
    child_id VARCHAR(64) NOT NULL DEFAULT 'all',
    title VARCHAR(150) NOT NULL,
    description TEXT,
    category VARCHAR(50) NOT NULL,
    icon VARCHAR(50) NOT NULL DEFAULT 'sparkles',
    stars_reward INTEGER NOT NULL CHECK (stars_reward > 0),
    days_of_week INTEGER[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}',
    scheduled_time VARCHAR(10),
    frequency VARCHAR(20) NOT NULL DEFAULT 'daily',
    requires_approval BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_missions_family_id ON rotina_magica.missions(family_id);
CREATE INDEX IF NOT EXISTS idx_missions_child_id ON rotina_magica.missions(child_id);

-- 6. CONCLUSÕES DE MISSÃO
CREATE TABLE IF NOT EXISTS rotina_magica.mission_completions (
    id VARCHAR(64) PRIMARY KEY,
    family_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.families(id) ON DELETE CASCADE,
    mission_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.missions(id) ON DELETE CASCADE,
    child_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.children(id) ON DELETE CASCADE,
    date_key VARCHAR(10) NOT NULL, -- YYYY-MM-DD
    status VARCHAR(30) NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('pending_approval', 'approved', 'rejected')),
    stars_awarded INTEGER NOT NULL DEFAULT 0,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ,
    review_note TEXT,
    idempotency_key VARCHAR(128)
);
CREATE INDEX IF NOT EXISTS idx_completions_family ON rotina_magica.mission_completions(family_id);
CREATE INDEX IF NOT EXISTS idx_completions_date ON rotina_magica.mission_completions(child_id, date_key);
CREATE UNIQUE INDEX IF NOT EXISTS uq_completions_idem ON rotina_magica.mission_completions(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- 7. TRANSAÇÕES DE ESTRELAS (LEDGER IMUTÁVEL DE CRÉDITOS E DÉBITOS)
CREATE TABLE IF NOT EXISTS rotina_magica.star_transactions (
    id VARCHAR(64) PRIMARY KEY,
    family_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.families(id) ON DELETE CASCADE,
    child_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.children(id) ON DELETE CASCADE,
    type VARCHAR(32) NOT NULL CHECK (type IN ('mission_reward', 'reward_redemption', 'redemption_refund', 'manual_adjustment')),
    amount INTEGER NOT NULL,
    description TEXT NOT NULL,
    reference_id VARCHAR(64),
    idempotency_key VARCHAR(128),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tx_family_child ON rotina_magica.star_transactions(family_id, child_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_tx_idem ON rotina_magica.star_transactions(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- 8. RECOMPENSAS
CREATE TABLE IF NOT EXISTS rotina_magica.rewards (
    id VARCHAR(64) PRIMARY KEY,
    family_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.families(id) ON DELETE CASCADE,
    authorized_child_id VARCHAR(64) NOT NULL DEFAULT 'all',
    title VARCHAR(150) NOT NULL,
    description TEXT,
    icon VARCHAR(50) NOT NULL DEFAULT 'gift',
    cost_stars INTEGER NOT NULL CHECK (cost_stars > 0),
    available BOOLEAN NOT NULL DEFAULT TRUE,
    redemption_limit INTEGER,
    redemptions_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_rewards_family ON rotina_magica.rewards(family_id);

-- 9. RESGATES DE RECOMPENSAS
CREATE TABLE IF NOT EXISTS rotina_magica.reward_redemptions (
    id VARCHAR(64) PRIMARY KEY,
    family_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.families(id) ON DELETE CASCADE,
    reward_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.rewards(id) ON DELETE CASCADE,
    child_id VARCHAR(64) NOT NULL REFERENCES rotina_magica.children(id) ON DELETE CASCADE,
    reward_title VARCHAR(150) NOT NULL,
    cost_stars INTEGER NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'delivered', 'rejected', 'cancelled')),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    response_note TEXT,
    idempotency_key VARCHAR(128)
);
CREATE INDEX IF NOT EXISTS idx_redemptions_family ON rotina_magica.reward_redemptions(family_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_redemptions_idem ON rotina_magica.reward_redemptions(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- 10. ESTADO DE COBRANÇA DA FAMÍLIA (STRIPE / SUPABASE)
CREATE TABLE IF NOT EXISTS rotina_magica.family_billing (
    family_id VARCHAR(64) PRIMARY KEY REFERENCES rotina_magica.families(id) ON DELETE CASCADE,
    stripe_customer_id VARCHAR(100),
    stripe_subscription_id VARCHAR(100),
    stripe_price_id VARCHAR(100),
    plan_tier VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'premium')),
    billing_cycle VARCHAR(20) CHECK (billing_cycle IN ('monthly', 'yearly')),
    currency VARCHAR(10) DEFAULT 'BRL',
    status VARCHAR(30) NOT NULL DEFAULT 'inactive',
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
    canceled_at TIMESTAMPTZ,
    last_payment_status VARCHAR(30),
    last_invoice_id VARCHAR(100),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_billing_customer ON rotina_magica.family_billing(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_billing_subscription ON rotina_magica.family_billing(stripe_subscription_id);

-- 11. REGISTRO DE EVENTOS DE WEBHOOK (IDEMPOTÊNCIA E AUDITORIA)
CREATE TABLE IF NOT EXISTS rotina_magica.stripe_webhook_events (
    event_id VARCHAR(100) PRIMARY KEY,
    event_type VARCHAR(100) NOT NULL,
    family_id VARCHAR(64) REFERENCES rotina_magica.families(id) ON DELETE SET NULL,
    customer_id VARCHAR(100),
    subscription_id VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'processed' CHECK (status IN ('processing', 'processed', 'failed', 'ignored')),
    error_message TEXT,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_webhook_family ON rotina_magica.stripe_webhook_events(family_id);
CREATE INDEX IF NOT EXISTS idx_webhook_type ON rotina_magica.stripe_webhook_events(event_type);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — POLÍTICAS DE ACESSO MULTI-TENANT POR FAMÍLIA
-- ============================================================================
ALTER TABLE rotina_magica.families ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotina_magica.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotina_magica.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotina_magica.children ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotina_magica.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotina_magica.mission_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotina_magica.star_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotina_magica.rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotina_magica.reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotina_magica.family_billing ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotina_magica.stripe_webhook_events ENABLE ROW LEVEL SECURITY;

-- Política de isolamento familiar: o service_role tem acesso irrestrito para operações do backend.
-- Acesso autenticado via cliente (caso utilizado futuramente com Supabase Auth) restrito pelo family_id no JWT.
DO $$
BEGIN
    -- families
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'rotina_magica' AND tablename = 'families' AND policyname = 'service_role_all_families') THEN
        CREATE POLICY service_role_all_families ON rotina_magica.families FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;

    -- sessions
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'rotina_magica' AND tablename = 'sessions' AND policyname = 'service_role_all_sessions') THEN
        CREATE POLICY service_role_all_sessions ON rotina_magica.sessions FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;

    -- password_reset_tokens
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'rotina_magica' AND tablename = 'password_reset_tokens' AND policyname = 'service_role_all_tokens') THEN
        CREATE POLICY service_role_all_tokens ON rotina_magica.password_reset_tokens FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;

    -- children
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'rotina_magica' AND tablename = 'children' AND policyname = 'service_role_all_children') THEN
        CREATE POLICY service_role_all_children ON rotina_magica.children FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;

    -- missions
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'rotina_magica' AND tablename = 'missions' AND policyname = 'service_role_all_missions') THEN
        CREATE POLICY service_role_all_missions ON rotina_magica.missions FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;

    -- completions
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'rotina_magica' AND tablename = 'mission_completions' AND policyname = 'service_role_all_completions') THEN
        CREATE POLICY service_role_all_completions ON rotina_magica.mission_completions FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;

    -- transactions
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'rotina_magica' AND tablename = 'star_transactions' AND policyname = 'service_role_all_transactions') THEN
        CREATE POLICY service_role_all_transactions ON rotina_magica.star_transactions FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;

    -- rewards
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'rotina_magica' AND tablename = 'rewards' AND policyname = 'service_role_all_rewards') THEN
        CREATE POLICY service_role_all_rewards ON rotina_magica.rewards FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;

    -- redemptions
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'rotina_magica' AND tablename = 'reward_redemptions' AND policyname = 'service_role_all_redemptions') THEN
        CREATE POLICY service_role_all_redemptions ON rotina_magica.reward_redemptions FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;

    -- family_billing
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'rotina_magica' AND tablename = 'family_billing' AND policyname = 'service_role_all_billing') THEN
        CREATE POLICY service_role_all_billing ON rotina_magica.family_billing FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;

    -- webhook_events
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'rotina_magica' AND tablename = 'stripe_webhook_events' AND policyname = 'service_role_all_webhook_events') THEN
        CREATE POLICY service_role_all_webhook_events ON rotina_magica.stripe_webhook_events FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;
END $$;


-- Durable application snapshot used by SupabaseDbStore. This keeps the current
-- domain model intact while moving persistence off ephemeral container storage.
CREATE TABLE IF NOT EXISTS rotina_magica.app_state (
  id text PRIMARY KEY CHECK (id = 'singleton'),
  version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO rotina_magica.app_state (id, version, payload)
VALUES (
  'singleton',
  0,
  '{"families":[],"sessions":[],"passwordResetTokens":[],"children":[],"missions":[],"completions":[],"transactions":[],"rewards":[],"redemptions":[],"billingEvents":[]}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE rotina_magica.app_state ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'rotina_magica' AND tablename = 'app_state'
      AND policyname = 'service_role_all_app_state'
  ) THEN
    CREATE POLICY service_role_all_app_state ON rotina_magica.app_state
      FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
END $$;

-- Atomic compare-and-swap prevents a stale app instance from silently
-- overwriting a newer snapshot. The service-role key is required for this RPC.
CREATE OR REPLACE FUNCTION rotina_magica.save_app_state(
  p_expected_version bigint,
  p_payload jsonb
)
RETURNS TABLE(saved boolean, version bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rotina_magica, pg_temp
AS $$
BEGIN
  RETURN QUERY
  UPDATE app_state AS state
     SET payload = p_payload,
         version = state.version + 1,
         updated_at = now()
   WHERE state.id = 'singleton'
     AND state.version = p_expected_version
  RETURNING true, state.version;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, COALESCE((SELECT state.version FROM app_state AS state WHERE state.id = 'singleton'), -1::bigint);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION rotina_magica.save_app_state(bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION rotina_magica.save_app_state(bigint, jsonb) TO service_role;
GRANT SELECT, INSERT, UPDATE ON rotina_magica.app_state TO service_role;
