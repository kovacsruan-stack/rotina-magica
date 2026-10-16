-- Rotina Mágica: PostgreSQL baseline compatible with current runtime string IDs.
-- Migration 001 is additive and intended for a NEW/empty database only.
-- Do not apply to production until reviewed against the exact runtime model.
BEGIN;

CREATE TABLE IF NOT EXISTS families (
  id TEXT PRIMARY KEY,
  family_name VARCHAR(120) NOT NULL,
  guardian_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash TEXT NOT NULL,
  parent_pin_hash TEXT NOT NULL,
  parent_pin_attempts INTEGER NOT NULL DEFAULT 0 CHECK (parent_pin_attempts >= 0),
  parent_pin_locked_until TIMESTAMPTZ,
  parent_pin_reset_required BOOLEAN NOT NULL DEFAULT FALSE,
  plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'premium')),
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  stripe_subscription_status TEXT NOT NULL DEFAULT 'inactive'
    CHECK (stripe_subscription_status IN ('inactive', 'active', 'past_due', 'canceled')),
  stripe_last_event_created BIGINT,
  lgpd_consent JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT families_email_unique UNIQUE (email),
  CONSTRAINT families_id_email_unique UNIQUE (id, email)
);
CREATE UNIQUE INDEX IF NOT EXISTS families_email_lower_unique ON families (LOWER(email));

CREATE TABLE IF NOT EXISTS child_profiles (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  birth_date DATE,
  photo_data_url TEXT CHECK (photo_data_url IS NULL OR length(photo_data_url) <= 174000), -- Optional optimized raster image, size-limited by runtime.
  avatar_id VARCHAR(30) NOT NULL DEFAULT 'fox',
  theme_color VARCHAR(30) NOT NULL DEFAULT 'amber',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (family_id, id)
);

CREATE TABLE IF NOT EXISTS missions (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id TEXT NOT NULL DEFAULT 'all',
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category VARCHAR(60) NOT NULL,
  icon VARCHAR(40) NOT NULL DEFAULT 'sparkles',
  stars_reward INTEGER NOT NULL CHECK (stars_reward > 0 AND stars_reward <= 100),
  days_of_week TEXT[] NOT NULL,
  scheduled_time VARCHAR(5),
  frequency TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly', 'once')),
  requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (family_id, id),
  CONSTRAINT missions_child_same_family FOREIGN KEY (family_id, child_id)
    REFERENCES child_profiles(family_id, id) DEFERRABLE INITIALLY DEFERRED
);

-- 'all' is a domain sentinel rather than a child ID, so its FK is enforced by
-- the trigger below only when child_id is not 'all'.
CREATE OR REPLACE FUNCTION validate_mission_child_family() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.child_id <> 'all' AND NOT EXISTS (
    SELECT 1 FROM child_profiles c
    WHERE c.id = NEW.child_id AND c.family_id = NEW.family_id
  ) THEN
    RAISE EXCEPTION 'mission child must belong to the same family'
      USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;
ALTER TABLE missions DROP CONSTRAINT IF EXISTS missions_child_same_family;
DROP TRIGGER IF EXISTS missions_child_family_guard ON missions;
CREATE TRIGGER missions_child_family_guard
BEFORE INSERT OR UPDATE OF family_id, child_id ON missions
FOR EACH ROW EXECUTE FUNCTION validate_mission_child_family();

CREATE TABLE IF NOT EXISTS mission_completions (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  child_id TEXT NOT NULL,
  date_key DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending_approval', 'approved', 'rejected')),
  stars_awarded INTEGER NOT NULL CHECK (stars_awarded >= 0),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  UNIQUE (mission_id, child_id, date_key),
  UNIQUE (family_id, id),
  FOREIGN KEY (family_id, mission_id) REFERENCES missions(family_id, id) ON DELETE CASCADE,
  FOREIGN KEY (family_id, child_id) REFERENCES child_profiles(family_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS star_transactions (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  child_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('mission_reward', 'reward_redemption', 'redemption_refund', 'manual_bonus')),
  amount INTEGER NOT NULL CHECK (amount <> 0),
  description TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (family_id, child_id) REFERENCES child_profiles(family_id, id) ON DELETE CASCADE,
  UNIQUE (type, reference_id)
);

CREATE TABLE IF NOT EXISTS rewards (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  authorized_child_id TEXT NOT NULL DEFAULT 'all',
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon VARCHAR(40) NOT NULL DEFAULT 'gift',
  cost_stars INTEGER NOT NULL CHECK (cost_stars > 0),
  available BOOLEAN NOT NULL DEFAULT TRUE,
  redemption_limit INTEGER CHECK (redemption_limit IS NULL OR redemption_limit > 0),
  redemptions_count INTEGER NOT NULL DEFAULT 0 CHECK (redemptions_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (family_id, id)
);

CREATE OR REPLACE FUNCTION validate_reward_child_family() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.authorized_child_id <> 'all' AND NOT EXISTS (
    SELECT 1 FROM child_profiles c
    WHERE c.id = NEW.authorized_child_id AND c.family_id = NEW.family_id
  ) THEN
    RAISE EXCEPTION 'reward child must belong to the same family'
      USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS rewards_child_family_guard ON rewards;
CREATE TRIGGER rewards_child_family_guard
BEFORE INSERT OR UPDATE OF family_id, authorized_child_id ON rewards
FOR EACH ROW EXECUTE FUNCTION validate_reward_child_family();

CREATE TABLE IF NOT EXISTS reward_redemptions (
  id TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  reward_id TEXT NOT NULL,
  child_id TEXT NOT NULL,
  reward_title VARCHAR(160) NOT NULL,
  cost_stars INTEGER NOT NULL CHECK (cost_stars > 0),
  status TEXT NOT NULL CHECK (status IN ('requested', 'approved', 'delivered', 'rejected', 'canceled')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  response_note TEXT,
  FOREIGN KEY (family_id, reward_id) REFERENCES rewards(family_id, id) ON DELETE CASCADE,
  FOREIGN KEY (family_id, child_id) REFERENCES child_profiles(family_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app_sessions (
  token TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS app_sessions_expiry_idx ON app_sessions(expires_at);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_hash TEXT PRIMARY KEY,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS password_reset_active_idx
  ON password_reset_tokens(family_id, expires_at) WHERE used = FALSE;

CREATE TABLE IF NOT EXISTS processed_stripe_events (
  event_id TEXT PRIMARY KEY,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS child_profiles_family_idx ON child_profiles(family_id);
CREATE INDEX IF NOT EXISTS missions_family_idx ON missions(family_id);
CREATE INDEX IF NOT EXISTS completions_family_date_idx ON mission_completions(family_id, date_key);
CREATE INDEX IF NOT EXISTS transactions_family_child_idx ON star_transactions(family_id, child_id);
CREATE INDEX IF NOT EXISTS redemptions_family_idx ON reward_redemptions(family_id);

-- Do not enable auth.uid()-based RLS here: the current Express session model
-- does not automatically establish Supabase auth.uid() in database sessions.
-- Enforce tenant scoping in repository queries, then add RLS only with a
-- documented server identity/role strategy and cross-tenant integration tests.

COMMIT;
