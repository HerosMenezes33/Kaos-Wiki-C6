-- KAOS Atlas — Player Hub 2.0 Persistent User, Character, Craft, Inventory, Quests, Goals, Notifications, Clans & CPs (Neon PostgreSQL)
-- Additive and idempotent. Preserves all existing tables and user rows.

CREATE TABLE IF NOT EXISTS kaos_player_profiles (
  user_id text PRIMARY KEY REFERENCES kaos_users(id) ON DELETE CASCADE,
  active_character_id text NOT NULL DEFAULT '',
  server_profile_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  hub_layout_json jsonb NOT NULL DEFAULT '["equipment","goals","missing","farm","crafting","notifications"]'::jsonb,
  workspace_layout_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  preferences_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  local_migrated_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kaos_player_characters (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  name text NOT NULL,
  role_type text NOT NULL DEFAULT 'main' CHECK (role_type IN ('main', 'box')),
  class_name text NOT NULL DEFAULT 'Fighter',
  level integer NOT NULL DEFAULT 1 CHECK (level >= 1 AND level <= 80),
  subclass text NOT NULL DEFAULT '',
  noblesse boolean NOT NULL DEFAULT false,
  availability text NOT NULL DEFAULT '',
  equipment_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  skills_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kaos_player_characters_user
  ON kaos_player_characters (user_id, created_at ASC);

CREATE TABLE IF NOT EXISTS kaos_player_inventory (
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  item_key text NOT NULL,
  item_name text NOT NULL,
  item_id integer,
  icon text NOT NULL DEFAULT '',
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_key)
);

CREATE TABLE IF NOT EXISTS kaos_player_quests (
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  character_id text NOT NULL DEFAULT '',
  quest_slug text NOT NULL,
  quest_title text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('planned', 'in_progress', 'completed')),
  completed_steps_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, character_id, quest_slug)
);

CREATE TABLE IF NOT EXISTS kaos_player_goals (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  character_id text NOT NULL DEFAULT '',
  goal_type text NOT NULL DEFAULT 'set' CHECK (goal_type IN ('set', 'recipe', 'quest', 'farm', 'raid', 'equipment', 'skill')),
  title text NOT NULL,
  target_slug text NOT NULL DEFAULT '',
  priority text NOT NULL DEFAULT 'media' CHECK (priority IN ('alta', 'media', 'baixa')),
  done boolean NOT NULL DEFAULT false,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kaos_player_goals_user
  ON kaos_player_goals (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS kaos_player_craft_projects (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  character_id text NOT NULL DEFAULT '',
  recipe_key text NOT NULL,
  target_name text NOT NULL,
  grade text NOT NULL DEFAULT 'NG',
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  yield_per_craft integer NOT NULL DEFAULT 1 CHECK (yield_per_craft >= 1),
  success_rate_pct integer NOT NULL DEFAULT 100 CHECK (success_rate_pct >= 1 AND success_rate_pct <= 100),
  scope text NOT NULL DEFAULT 'individual' CHECK (scope IN ('individual', 'cp-shared')),
  owner_name text NOT NULL DEFAULT '',
  reserved_materials_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  completed_count integer NOT NULL DEFAULT 0 CHECK (completed_count >= 0),
  attempts_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'concluido')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kaos_player_craft_projects_user
  ON kaos_player_craft_projects (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS kaos_player_notifications (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'pessoal',
  severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'persistent', 'important')),
  title text NOT NULL,
  message text NOT NULL DEFAULT '',
  route text NOT NULL DEFAULT '/companion',
  read boolean NOT NULL DEFAULT false,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kaos_player_notifications_user
  ON kaos_player_notifications (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS kaos_clans (
  id text PRIMARY KEY,
  name text NOT NULL,
  tag text NOT NULL DEFAULT '',
  server_name text NOT NULL DEFAULT '',
  leader_user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kaos_clan_cps (
  id text PRIMARY KEY,
  clan_id text NOT NULL REFERENCES kaos_clans(id) ON DELETE CASCADE,
  name text NOT NULL,
  leader_user_id text REFERENCES kaos_users(id) ON DELETE SET NULL,
  schedule text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kaos_clan_cps_clan
  ON kaos_clan_cps (clan_id);

CREATE TABLE IF NOT EXISTS kaos_clan_members (
  clan_id text NOT NULL REFERENCES kaos_clans(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  cp_id text REFERENCES kaos_clan_cps(id) ON DELETE SET NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('clan_leader', 'cp_leader', 'member')),
  character_name text NOT NULL DEFAULT '',
  class_name text NOT NULL DEFAULT '',
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (clan_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_kaos_clan_members_user
  ON kaos_clan_members (user_id);

CREATE TABLE IF NOT EXISTS kaos_clan_invites (
  code text PRIMARY KEY,
  clan_id text NOT NULL REFERENCES kaos_clans(id) ON DELETE CASCADE,
  cp_id text REFERENCES kaos_clan_cps(id) ON DELETE SET NULL,
  role_grant text NOT NULL DEFAULT 'member' CHECK (role_grant IN ('cp_leader', 'member')),
  created_by_user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
  max_uses integer NOT NULL DEFAULT 10 CHECK (max_uses >= 1 AND max_uses <= 100),
  uses_count integer NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
