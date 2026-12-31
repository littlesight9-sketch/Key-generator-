-- License Premium backend schema (PostgreSQL / Neon).
-- Every statement is safe to run again on startup.

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username varchar(24) NOT NULL CHECK (char_length(username) BETWEEN 3 AND 24),
  email varchar(254) NOT NULL UNIQUE CHECK (email = lower(email) AND char_length(email) BETWEEN 5 AND 254),
  role varchar(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'super_reseller', 'admin')),
  password_hash bytea NOT NULL,
  password_salt bytea NOT NULL,
  password_algo varchar(20) NOT NULL DEFAULT 'scrypt-v1',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Older databases used a role check without super_reseller. Replace it once.
DO $$
BEGIN
  ALTER TABLE users ALTER COLUMN role TYPE varchar(20);
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'users'::regclass
      AND conname = 'users_role_check'
      AND pg_get_constraintdef(oid) LIKE '%super_reseller%'
  ) THEN
    ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
    ALTER TABLE users ADD CONSTRAINT users_role_check
      CHECK (role IN ('user', 'super_reseller', 'admin'));
  END IF;
END $$;

-- Short standard keys need a smaller minimum length. Replace the old check.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'license_keys'::regclass
      AND conname = 'license_keys_key_value_check'
      AND pg_get_constraintdef(oid) LIKE '%>= 4%'
  ) THEN
    ALTER TABLE license_keys DROP CONSTRAINT IF EXISTS license_keys_key_value_check;
    ALTER TABLE license_keys ADD CONSTRAINT license_keys_key_value_check
      CHECK (char_length(key_value) BETWEEN 4 AND 64);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS app_settings (
  key varchar(40) PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wallets (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance_cents integer NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  CHECK (expires_at > created_at)
);

CREATE TABLE IF NOT EXISTS license_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key_value text NOT NULL UNIQUE CHECK (char_length(key_value) BETWEEN 4 AND 64),
  product_id text NOT NULL,
  product_name text NOT NULL,
  validity_id text NOT NULL,
  validity_label text NOT NULL,
  days integer CHECK (days IS NULL OR days > 0),
  cost_cents integer NOT NULL CHECK (cost_cents >= 0),
  status text NOT NULL DEFAULT 'unused' CHECK (status IN ('unused', 'active', 'revoked')),
  hwid text CHECK (hwid IS NULL OR char_length(hwid) <= 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  CHECK (status <> 'active' OR (hwid IS NOT NULL AND activated_at IS NOT NULL)),
  CHECK (status <> 'unused' OR activated_at IS NULL)
);

CREATE TABLE IF NOT EXISTS activation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_id uuid NOT NULL REFERENCES license_keys(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  CHECK ((status = 'pending') = (resolved_at IS NULL))
);

CREATE TABLE IF NOT EXISTS payment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_paise integer NOT NULL CHECK (amount_paise BETWEEN 1000 AND 20000000),
  credit_cents integer NOT NULL CHECK (credit_cents > 0),
  txn_id varchar(64) NOT NULL,
  proof_image text NOT NULL CHECK (char_length(proof_image) BETWEEN 40 AND 2500000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  CHECK ((status = 'pending') = (resolved_at IS NULL))
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action varchar(80) NOT NULL,
  detail varchar(500) NOT NULL,
  amount_cents integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS login_attempts (
  attempt_key char(64) PRIMARY KEY,
  email varchar(254) NOT NULL,
  fail_count integer NOT NULL DEFAULT 0 CHECK (fail_count >= 0),
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_keys_owner_created ON license_keys (owner_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_keys_status ON license_keys (status);
CREATE INDEX IF NOT EXISTS idx_requests_key_requested ON activation_requests (key_id, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_requested_by ON activation_requests (requested_by, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_status ON activation_requests (status, requested_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_requests_one_pending_per_key
  ON activation_requests (key_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_logs_user_created ON activity_logs (user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_payments_user_requested ON payment_requests (user_id, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payment_requests (status, requested_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_txn_unique ON payment_requests (lower(txn_id));
CREATE INDEX IF NOT EXISTS idx_login_attempts_email ON login_attempts (email);
