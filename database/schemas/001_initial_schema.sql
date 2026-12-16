-- KAOS Atlas Relational Database Schema v1.0
-- Chronicle: Lineage II Interlude
-- Compatible with SQLite (local/build) and portable to PostgreSQL (future multi-user backend)

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  base_url TEXT NOT NULL,
  role TEXT NOT NULL,
  license_policy TEXT NOT NULL,
  runtime_dependency INTEGER NOT NULL DEFAULT 0,
  robots_checked_at TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS import_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL UNIQUE,
  source_id TEXT NOT NULL REFERENCES sources(id),
  mode TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  status TEXT NOT NULL,
  records_discovered INTEGER NOT NULL DEFAULT 0,
  records_imported INTEGER NOT NULL DEFAULT 0,
  records_skipped INTEGER NOT NULL DEFAULT 0,
  warnings_count INTEGER NOT NULL DEFAULT 0,
  summary_json TEXT
);

CREATE TABLE IF NOT EXISTS regions (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  min_level INTEGER,
  max_level INTEGER,
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  source_id TEXT REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS maps (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  asset_path TEXT NOT NULL,
  width_px INTEGER NOT NULL,
  height_px INTEGER NOT NULL,
  world_min_x INTEGER,
  world_max_x INTEGER,
  world_min_y INTEGER,
  world_max_y INTEGER,
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  source_id TEXT REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS locations (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  region_id TEXT REFERENCES regions(id),
  location_type TEXT NOT NULL DEFAULT 'zone',
  map_x REAL,
  map_y REAL,
  coordinate_precision TEXT NOT NULL DEFAULT 'unknown',
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  source_id TEXT REFERENCES sources(id),
  source_url TEXT
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  file_path TEXT NOT NULL UNIQUE,
  sha256 TEXT,
  size_bytes INTEGER NOT NULL,
  mime_type TEXT,
  source_id TEXT REFERENCES sources(id),
  license_status TEXT NOT NULL DEFAULT 'local-verified',
  verified_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS npcs (
  id TEXT PRIMARY KEY,
  game_id INTEGER UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'NPC',
  location_id TEXT REFERENCES locations(id),
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  source_id TEXT REFERENCES sources(id),
  source_url TEXT
);

CREATE TABLE IF NOT EXISTS npc_locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  npc_id TEXT NOT NULL REFERENCES npcs(id) ON DELETE CASCADE,
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  map_x REAL,
  map_y REAL,
  coordinate_precision TEXT NOT NULL DEFAULT 'unknown',
  UNIQUE(npc_id, location_id)
);

CREATE TABLE IF NOT EXISTS monsters (
  id TEXT PRIMARY KEY,
  game_id INTEGER NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  level INTEGER NOT NULL,
  behavior TEXT NOT NULL DEFAULT 'Desconhecido',
  gender TEXT,
  exp INTEGER,
  sp INTEGER,
  hp INTEGER,
  p_atk INTEGER,
  m_atk INTEGER,
  run_speed INTEGER,
  attack_range INTEGER,
  image_asset_id TEXT REFERENCES assets(id),
  spawn_asset_id TEXT REFERENCES assets(id),
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  source_id TEXT REFERENCES sources(id),
  source_checked_at TEXT
);

CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  game_id INTEGER UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  item_type TEXT NOT NULL DEFAULT 'material',
  grade TEXT,
  icon_asset_id TEXT REFERENCES assets(id),
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  source_id TEXT REFERENCES sources(id),
  source_url TEXT
);

CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  grade TEXT NOT NULL,
  category TEXT NOT NULL,
  method TEXT NOT NULL,
  recipe_chance REAL,
  monster_id TEXT REFERENCES monsters(id),
  item_id TEXT REFERENCES items(id),
  icon_asset_id TEXT REFERENCES assets(id),
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  source_id TEXT REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS recipe_ingredients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  ingredient_item_id TEXT NOT NULL REFERENCES items(id),
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  source_id TEXT REFERENCES sources(id),
  UNIQUE(recipe_id, ingredient_item_id)
);

CREATE TABLE IF NOT EXISTS monster_drops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  monster_id TEXT NOT NULL REFERENCES monsters(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id),
  chance_text TEXT NOT NULL,
  chance_pct REAL,
  source_id TEXT REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS monster_spoils (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  monster_id TEXT NOT NULL REFERENCES monsters(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id),
  chance_text TEXT NOT NULL,
  chance_pct REAL,
  source_id TEXT REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS monster_spawns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  monster_id TEXT NOT NULL REFERENCES monsters(id) ON DELETE CASCADE,
  location_id TEXT REFERENCES locations(id),
  map_id TEXT REFERENCES maps(id),
  map_x REAL,
  map_y REAL,
  coordinate_precision TEXT NOT NULL DEFAULT 'overlay-layer',
  spawn_asset_id TEXT REFERENCES assets(id)
);

CREATE TABLE IF NOT EXISTS quests (
  id TEXT PRIMARY KEY,
  game_quest_id INTEGER,
  source_post_id INTEGER UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  category TEXT NOT NULL,
  min_level INTEGER,
  max_level INTEGER,
  repeatable INTEGER NOT NULL DEFAULT 0,
  race_restriction TEXT NOT NULL DEFAULT 'Todas as raças',
  class_restriction TEXT,
  starting_npc_id TEXT REFERENCES npcs(id),
  starting_location_id TEXT REFERENCES locations(id),
  summary_pt TEXT NOT NULL,
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  license_status TEXT NOT NULL DEFAULT 'factual-metadata-only',
  source_id TEXT NOT NULL REFERENCES sources(id),
  source_url TEXT NOT NULL,
  fetched_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quest_steps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quest_id TEXT NOT NULL REFERENCES quests(id) ON DELETE CASCADE,
  step_order INTEGER NOT NULL,
  title_pt TEXT NOT NULL,
  summary_pt TEXT NOT NULL,
  npc_id TEXT REFERENCES npcs(id),
  location_id TEXT REFERENCES locations(id),
  UNIQUE(quest_id, step_order)
);

CREATE TABLE IF NOT EXISTS quest_requirements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quest_id TEXT NOT NULL REFERENCES quests(id) ON DELETE CASCADE,
  requirement_type TEXT NOT NULL,
  description_pt TEXT NOT NULL,
  related_quest_id TEXT REFERENCES quests(id),
  related_item_id TEXT REFERENCES items(id)
);

CREATE TABLE IF NOT EXISTS quest_objectives (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quest_id TEXT NOT NULL REFERENCES quests(id) ON DELETE CASCADE,
  objective_type TEXT NOT NULL,
  monster_id TEXT REFERENCES monsters(id),
  item_id TEXT REFERENCES items(id),
  target_name TEXT NOT NULL,
  quantity INTEGER
);

CREATE TABLE IF NOT EXISTS quest_rewards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quest_id TEXT NOT NULL REFERENCES quests(id) ON DELETE CASCADE,
  reward_type TEXT NOT NULL,
  item_id TEXT REFERENCES items(id),
  reward_name TEXT NOT NULL,
  guaranteed INTEGER NOT NULL DEFAULT 1,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS equipment (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL UNIQUE REFERENCES items(id),
  slot TEXT NOT NULL,
  grade TEXT NOT NULL,
  p_atk INTEGER,
  m_atk INTEGER,
  p_def INTEGER,
  m_def INTEGER,
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  source_id TEXT REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  race TEXT NOT NULL,
  tier INTEGER NOT NULL,
  parent_class_id TEXT REFERENCES classes(id),
  archetype TEXT NOT NULL,
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  source_id TEXT REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS skills (
  id TEXT PRIMARY KEY,
  game_skill_id INTEGER UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  class_id TEXT REFERENCES classes(id),
  min_level INTEGER,
  skill_type TEXT,
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  source_id TEXT REFERENCES sources(id),
  source_url TEXT
);

CREATE TABLE IF NOT EXISTS mechanics_articles (
  id TEXT PRIMARY KEY,
  source_post_id INTEGER UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_pt TEXT NOT NULL,
  topic TEXT NOT NULL,
  interlude_compatibility TEXT NOT NULL,
  compatibility_reason TEXT NOT NULL,
  summary_pt TEXT NOT NULL,
  sections_json TEXT NOT NULL,
  requirements_json TEXT NOT NULL,
  internal_links_json TEXT NOT NULL,
  external_images_count INTEGER NOT NULL DEFAULT 0,
  local_image_path TEXT NOT NULL,
  tables_count INTEGER NOT NULL DEFAULT 0,
  formulas_count INTEGER NOT NULL DEFAULT 0,
  chronicle TEXT NOT NULL DEFAULT 'Interlude',
  source_id TEXT NOT NULL REFERENCES sources(id),
  source_url TEXT NOT NULL,
  fetched_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mechanics_tables (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  article_id TEXT NOT NULL REFERENCES mechanics_articles(id) ON DELETE CASCADE,
  table_index INTEGER NOT NULL,
  caption TEXT,
  headers_json TEXT NOT NULL,
  rows_json TEXT NOT NULL,
  UNIQUE(article_id, table_index)
);

CREATE TABLE IF NOT EXISTS mechanics_formulas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  article_id TEXT NOT NULL REFERENCES mechanics_articles(id) ON DELETE CASCADE,
  formula_index INTEGER NOT NULL,
  expression TEXT NOT NULL,
  context_pt TEXT,
  validated INTEGER NOT NULL DEFAULT 0,
  calculator_id TEXT,
  UNIQUE(article_id, formula_index)
);

CREATE TABLE IF NOT EXISTS armor_sets (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  grade TEXT NOT NULL,
  armor_type TEXT NOT NULL,
  set_bonuses_json TEXT NOT NULL,
  shield_bonuses_json TEXT NOT NULL,
  enchant_bonuses_json TEXT NOT NULL,
  has_sealed INTEGER NOT NULL DEFAULT 0,
  chronicle TEXT NOT NULL DEFAULT 'Interlude C6',
  source_id TEXT NOT NULL REFERENCES sources(id),
  source_url TEXT NOT NULL,
  fetched_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS armor_set_pieces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  set_id TEXT NOT NULL REFERENCES armor_sets(id) ON DELETE CASCADE,
  piece_order INTEGER NOT NULL,
  piece_name TEXT NOT NULL,
  slot_hint TEXT NOT NULL,
  UNIQUE(set_id, piece_order)
);

CREATE INDEX IF NOT EXISTS idx_recipes_monster ON recipes(monster_id);
CREATE INDEX IF NOT EXISTS idx_recipes_grade ON recipes(grade);
CREATE INDEX IF NOT EXISTS idx_monster_drops_monster ON monster_drops(monster_id);
CREATE INDEX IF NOT EXISTS idx_monster_drops_item ON monster_drops(item_id);
CREATE INDEX IF NOT EXISTS idx_monster_spoils_monster ON monster_spoils(monster_id);
CREATE INDEX IF NOT EXISTS idx_monster_spoils_item ON monster_spoils(item_id);
CREATE INDEX IF NOT EXISTS idx_quests_category ON quests(category);
CREATE INDEX IF NOT EXISTS idx_quests_min_level ON quests(min_level);
CREATE INDEX IF NOT EXISTS idx_quest_objectives_monster ON quest_objectives(monster_id);
CREATE INDEX IF NOT EXISTS idx_quest_rewards_item ON quest_rewards(item_id);
