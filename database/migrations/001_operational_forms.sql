-- KAOS Wiki operational forms (Neon PostgreSQL)
-- Additive and idempotent. Never run automatically during an application request.

CREATE TABLE IF NOT EXISTS kaos_schema_migrations (
  version text PRIMARY KEY,
  checksum_sha256 text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS form_rate_limits (
  subject_hash text NOT NULL,
  form_type text NOT NULL,
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 1 CHECK (request_count > 0),
  PRIMARY KEY (subject_hash, form_type, window_started_at)
);

CREATE TABLE IF NOT EXISTS form_idempotency_keys (
  idempotency_key text PRIMARY KEY,
  form_type text NOT NULL,
  submission_id text NOT NULL,
  response_json jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  message text NOT NULL,
  name text NOT NULL DEFAULT '',
  email_ciphertext text,
  email_hash text,
  email_masked text,
  locale text NOT NULL DEFAULT 'pt-BR',
  source_url text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','triaged','in_progress','waiting_user','resolved','archived','spam')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  assignee_id text,
  response_channel text,
  response_body text,
  responded_at timestamptz,
  request_ip_hash text,
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

CREATE TABLE IF NOT EXISTS feedback_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  message text NOT NULL,
  category text NOT NULL DEFAULT 'suggestion',
  name text NOT NULL DEFAULT '',
  email_ciphertext text,
  email_hash text,
  email_masked text,
  locale text NOT NULL DEFAULT 'pt-BR',
  source_url text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','triaged','in_progress','waiting_user','resolved','archived','spam')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  assignee_id text,
  response_channel text,
  response_body text,
  responded_at timestamptz,
  request_ip_hash text,
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

CREATE TABLE IF NOT EXISTS bug_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  message text NOT NULL,
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high','critical')),
  reproduction_steps text NOT NULL DEFAULT '',
  expected_behavior text NOT NULL DEFAULT '',
  actual_behavior text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  email_ciphertext text,
  email_hash text,
  email_masked text,
  locale text NOT NULL DEFAULT 'pt-BR',
  source_url text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','triaged','in_progress','waiting_user','resolved','archived','spam')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  assignee_id text,
  response_channel text,
  response_body text,
  responded_at timestamptz,
  request_ip_hash text,
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

CREATE TABLE IF NOT EXISTS content_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  message text NOT NULL,
  entity_ref text NOT NULL,
  proposed_value text NOT NULL DEFAULT '',
  evidence_url text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  email_ciphertext text,
  email_hash text,
  email_masked text,
  locale text NOT NULL DEFAULT 'pt-BR',
  source_url text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','triaged','in_progress','waiting_user','resolved','archived','spam')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  assignee_id text,
  response_channel text,
  response_body text,
  responded_at timestamptz,
  request_ip_hash text,
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

CREATE TABLE IF NOT EXISTS partnership_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  message text NOT NULL,
  organization text NOT NULL,
  website_url text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  email_ciphertext text NOT NULL,
  email_hash text NOT NULL,
  email_masked text NOT NULL,
  locale text NOT NULL DEFAULT 'pt-BR',
  source_url text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','triaged','in_progress','waiting_user','resolved','archived','spam')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  assignee_id text,
  response_channel text,
  response_body text,
  responded_at timestamptz,
  request_ip_hash text,
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

-- Reuse the existing community_submissions name and enrich it without dropping data.
CREATE TABLE IF NOT EXISTS community_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'screenshot',
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  entity_ref text NOT NULL DEFAULT '',
  author_name text NOT NULL DEFAULT 'Jogador C6',
  media_url text,
  media_storage_key text,
  media_mime text,
  media_size_bytes bigint NOT NULL DEFAULT 0,
  media_sha256 text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','archived','spam')),
  moderation_note text NOT NULL DEFAULT '',
  moderated_by text,
  moderated_at timestamptz,
  assignee_id text,
  locale text NOT NULL DEFAULT 'pt-BR',
  source_url text NOT NULL DEFAULT '',
  request_ip_hash text,
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

ALTER TABLE community_submissions ADD COLUMN IF NOT EXISTS media_url text;
ALTER TABLE community_submissions ADD COLUMN IF NOT EXISTS media_storage_key text;
ALTER TABLE community_submissions ADD COLUMN IF NOT EXISTS assignee_id text;
ALTER TABLE community_submissions ADD COLUMN IF NOT EXISTS locale text NOT NULL DEFAULT 'pt-BR';
ALTER TABLE community_submissions ADD COLUMN IF NOT EXISTS source_url text NOT NULL DEFAULT '';
ALTER TABLE community_submissions ADD COLUMN IF NOT EXISTS request_ip_hash text;
ALTER TABLE community_submissions ADD COLUMN IF NOT EXISTS user_agent text NOT NULL DEFAULT '';
ALTER TABLE community_submissions ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE community_submissions ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE community_submissions ADD COLUMN IF NOT EXISTS legacy_source text;
ALTER TABLE community_submissions ADD COLUMN IF NOT EXISTS legacy_id bigint;
CREATE UNIQUE INDEX IF NOT EXISTS community_submissions_legacy_source_id_idx
  ON community_submissions(legacy_source, legacy_id)
  WHERE legacy_source IS NOT NULL AND legacy_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS form_audit_log (
  id bigserial PRIMARY KEY,
  actor_id text,
  actor_role text NOT NULL DEFAULT 'anonymous',
  action text NOT NULL,
  form_type text NOT NULL,
  submission_id text,
  changes_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  request_ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS form_response_outbox (
  id bigserial PRIMARY KEY,
  form_type text NOT NULL,
  submission_id text NOT NULL,
  recipient_ciphertext text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  provider text NOT NULL DEFAULT 'resend',
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed','cancelled')),
  provider_message_id text,
  last_error text,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS legacy_source text;
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS legacy_id bigint;
ALTER TABLE feedback_submissions ADD COLUMN IF NOT EXISTS legacy_source text;
ALTER TABLE feedback_submissions ADD COLUMN IF NOT EXISTS legacy_id bigint;
ALTER TABLE bug_reports ADD COLUMN IF NOT EXISTS legacy_source text;
ALTER TABLE bug_reports ADD COLUMN IF NOT EXISTS legacy_id bigint;
ALTER TABLE content_corrections ADD COLUMN IF NOT EXISTS legacy_source text;
ALTER TABLE content_corrections ADD COLUMN IF NOT EXISTS legacy_id bigint;
ALTER TABLE partnership_requests ADD COLUMN IF NOT EXISTS legacy_source text;
ALTER TABLE partnership_requests ADD COLUMN IF NOT EXISTS legacy_id bigint;
CREATE UNIQUE INDEX IF NOT EXISTS contact_messages_legacy_source_id_idx ON contact_messages(legacy_source,legacy_id) WHERE legacy_source IS NOT NULL AND legacy_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS feedback_submissions_legacy_source_id_idx ON feedback_submissions(legacy_source,legacy_id) WHERE legacy_source IS NOT NULL AND legacy_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS bug_reports_legacy_source_id_idx ON bug_reports(legacy_source,legacy_id) WHERE legacy_source IS NOT NULL AND legacy_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS content_corrections_legacy_source_id_idx ON content_corrections(legacy_source,legacy_id) WHERE legacy_source IS NOT NULL AND legacy_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS partnership_requests_legacy_source_id_idx ON partnership_requests(legacy_source,legacy_id) WHERE legacy_source IS NOT NULL AND legacy_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS contact_messages_status_created_idx ON contact_messages(status, created_at DESC);
CREATE INDEX IF NOT EXISTS feedback_submissions_status_created_idx ON feedback_submissions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS bug_reports_status_created_idx ON bug_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS content_corrections_status_created_idx ON content_corrections(status, created_at DESC);
CREATE INDEX IF NOT EXISTS partnership_requests_status_created_idx ON partnership_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS community_submissions_status_created_idx ON community_submissions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS form_audit_log_submission_idx ON form_audit_log(form_type, submission_id, created_at DESC);
CREATE INDEX IF NOT EXISTS form_rate_limits_cleanup_idx ON form_rate_limits(window_started_at);
CREATE INDEX IF NOT EXISTS form_idempotency_expiry_idx ON form_idempotency_keys(expires_at);

COMMENT ON TABLE contact_messages IS 'Private institutional inbox; never exposed by public listing endpoints.';
COMMENT ON TABLE partnership_requests IS 'Private partnership inbox; never exposed by public listing endpoints.';
COMMENT ON TABLE community_submissions IS 'Public contributions; visible publicly only after explicit approval.';
