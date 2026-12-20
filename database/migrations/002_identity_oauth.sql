-- KAOS Wiki Identity, OAuth 2.0 (Google + Discord) & Persistent Sessions (Neon PostgreSQL)
-- Additive and idempotent. Safe for production databases; preserves all existing tables and rows.

CREATE TABLE IF NOT EXISTS kaos_schema_migrations (
  version text PRIMARY KEY,
  checksum_sha256 text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kaos_users (
  id text PRIMARY KEY,
  primary_provider text NOT NULL DEFAULT 'discord' CHECK (primary_provider IN ('google', 'discord')),
  display_name text NOT NULL DEFAULT 'Jogador KAOS',
  public_nickname text NOT NULL,
  email_private text NOT NULL DEFAULT '',
  email_verified boolean NOT NULL DEFAULT false,
  avatar_url text NOT NULL DEFAULT '',
  server_name text NOT NULL DEFAULT '',
  main_class text NOT NULL DEFAULT '',
  language text NOT NULL DEFAULT 'pt' CHECK (language IN ('pt', 'en', 'ru', 'es')),
  clan_role text NOT NULL DEFAULT 'member' CHECK (clan_role IN ('member', 'cp_leader', 'clan_leader')),
  notifications_json jsonb NOT NULL DEFAULT '{"comments":true,"updates":true,"moderation":true}'::jsonb,
  permissions_json jsonb NOT NULL DEFAULT '["community:write"]'::jsonb,
  banned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kaos_users_email_lower
  ON kaos_users (LOWER(email_private))
  WHERE email_private <> '';

CREATE TABLE IF NOT EXISTS kaos_oauth_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('google', 'discord')),
  provider_account_id text NOT NULL,
  provider_email text NOT NULL DEFAULT '',
  email_verified boolean NOT NULL DEFAULT false,
  provider_username text NOT NULL DEFAULT '',
  avatar_url text NOT NULL DEFAULT '',
  linked_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_account_id)
);

CREATE INDEX IF NOT EXISTS idx_kaos_oauth_accounts_user_id
  ON kaos_oauth_accounts (user_id);

CREATE TABLE IF NOT EXISTS kaos_user_sessions (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  ip text NOT NULL DEFAULT '',
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_kaos_user_sessions_user_id
  ON kaos_user_sessions (user_id);

CREATE INDEX IF NOT EXISTS idx_kaos_user_sessions_expires_at
  ON kaos_user_sessions (expires_at);

CREATE TABLE IF NOT EXISTS kaos_oauth_states (
  state text PRIMARY KEY,
  provider text NOT NULL CHECK (provider IN ('google', 'discord')),
  code_verifier text NOT NULL,
  nonce text NOT NULL,
  state_cookie_hash text NOT NULL DEFAULT '',
  link_user_id text,
  return_to text NOT NULL DEFAULT '/',
  ip text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_kaos_oauth_states_expires_at
  ON kaos_oauth_states (expires_at);

CREATE TABLE IF NOT EXISTS kaos_auth_events (
  id bigserial PRIMARY KEY,
  user_id text REFERENCES kaos_users(id) ON DELETE SET NULL,
  provider text NOT NULL DEFAULT '',
  event_type text NOT NULL,
  ip text NOT NULL DEFAULT '',
  user_agent text NOT NULL DEFAULT '',
  metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kaos_auth_events_user_created
  ON kaos_auth_events (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS kaos_authorized_leaders (
  email text PRIMARY KEY,
  role text NOT NULL DEFAULT 'clan_leader' CHECK (role IN ('clan_leader', 'cp_leader')),
  clan_name text NOT NULL DEFAULT '',
  authorized_by text NOT NULL DEFAULT 'admin',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kaos_user_favorites (
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, entity_type, entity_id)
);

CREATE TABLE IF NOT EXISTS kaos_community_comments (
  id bigserial PRIMARY KEY,
  entity_ref text NOT NULL,
  parent_id bigint REFERENCES kaos_community_comments(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  body text NOT NULL,
  upvotes integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'pending', 'hidden', 'rejected')),
  moderation_note text NOT NULL DEFAULT '',
  moderated_by text,
  moderated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kaos_community_comments_entity
  ON kaos_community_comments (entity_ref, created_at DESC);

CREATE TABLE IF NOT EXISTS kaos_community_votes (
  comment_id bigint NOT NULL REFERENCES kaos_community_comments(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  value integer NOT NULL DEFAULT 1,
  PRIMARY KEY (comment_id, user_id)
);
