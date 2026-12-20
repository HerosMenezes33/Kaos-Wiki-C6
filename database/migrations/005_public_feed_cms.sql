-- KAOS Wiki Public Editorial Feed (Neon PostgreSQL)
-- Additive and idempotent. Mirrors KAOS ADMIN CMS published posts without test records.

CREATE TABLE IF NOT EXISTS kaos_schema_migrations (
  version text PRIMARY KEY,
  checksum_sha256 text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cms_posts (
  id bigserial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  kind text NOT NULL DEFAULT 'news' CHECK (kind IN ('news','patch-note','update','guide')),
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  cover_image text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  is_test boolean NOT NULL DEFAULT false,
  author_id text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE cms_posts ADD COLUMN IF NOT EXISTS cover_image text NOT NULL DEFAULT '';
ALTER TABLE cms_posts ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE cms_posts ADD COLUMN IF NOT EXISTS author_id text;
ALTER TABLE cms_posts ADD COLUMN IF NOT EXISTS published_at timestamptz;
ALTER TABLE cms_posts ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE cms_posts ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS cms_posts_public_feed_idx
  ON cms_posts(status, is_test, published_at DESC, updated_at DESC);

COMMENT ON TABLE cms_posts IS 'Editorial posts managed by KAOS ADMIN; public feed exposes only published non-test records.';
