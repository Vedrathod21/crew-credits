-- CLOUD DYNASTY — CREW CREDITS
-- Migration 001: Core Read-Model & Financial Index Schema (Blueprint §7)
-- Note: Local SQL tables serve as queryable indexes/records; authoritative commitments
-- derive from signed protocol events, executed agreements, and evidence hashes.

CREATE TABLE IF NOT EXISTS participants (
  did TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  public_key_pem TEXT NOT NULL,
  key_version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  organization_id TEXT,
  roles JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS organizations (
  organization_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  org_type TEXT NOT NULL,
  created_by_did TEXT NOT NULL REFERENCES participants(did),
  representative_dids JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
  project_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES participants(did),
  description TEXT NOT NULL DEFAULT '',
  industry_template TEXT NOT NULL DEFAULT 'film-media',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS memberships (
  id SERIAL PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
  did TEXT NOT NULL REFERENCES participants(did),
  role TEXT NOT NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, did, role)
);

CREATE TABLE IF NOT EXISTS contributions (
  contribution_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
  contributor_did TEXT NOT NULL REFERENCES participants(did),
  role TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  department TEXT,
  status TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS evidence (
  evidence_id TEXT PRIMARY KEY,
  contribution_id TEXT NOT NULL REFERENCES contributions(contribution_id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  media_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  uploaded_by TEXT NOT NULL REFERENCES participants(did),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
  review_id TEXT PRIMARY KEY,
  contribution_id TEXT NOT NULL REFERENCES contributions(contribution_id) ON DELETE CASCADE,
  reviewer_did TEXT NOT NULL REFERENCES participants(did),
  decision TEXT NOT NULL,
  comments TEXT NOT NULL DEFAULT '',
  conflict_declared BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (contribution_id, reviewer_did)
);

CREATE TABLE IF NOT EXISTS agreements (
  agreement_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(project_id),
  title TEXT NOT NULL,
  agreement_type TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  terms_summary TEXT NOT NULL,
  terms_hash TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rights_claims (
  rights_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(project_id),
  contribution_id TEXT NOT NULL REFERENCES contributions(contribution_id),
  holder_did TEXT NOT NULL REFERENCES participants(did),
  rights_category TEXT NOT NULL,
  scope_description TEXT NOT NULL,
  retained_by_contributor BOOLEAN NOT NULL DEFAULT TRUE,
  agreement_id TEXT REFERENCES agreements(agreement_id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS journal_entries (
  entry_id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  description TEXT NOT NULL,
  debit_account TEXT NOT NULL,
  credit_account TEXT NOT NULL,
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL,
  category TEXT NOT NULL,
  project_id TEXT,
  contributor_did TEXT,
  reference TEXT,
  idempotency_key TEXT UNIQUE,
  reversed_entry_id TEXT REFERENCES journal_entries(entry_id)
);

CREATE TABLE IF NOT EXISTS disputes (
  dispute_id TEXT PRIMARY KEY,
  project_id TEXT,
  target_id TEXT NOT NULL,
  opened_by_did TEXT NOT NULL REFERENCES participants(did),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL,
  arbiter_did TEXT,
  resolution TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS audit_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  schema_version TEXT NOT NULL,
  project_id TEXT,
  actor_did TEXT NOT NULL,
  sequence BIGINT NOT NULL UNIQUE,
  timestamp TIMESTAMPTZ NOT NULL,
  payload JSONB NOT NULL,
  payload_hash TEXT NOT NULL,
  previous_event_hash TEXT,
  signature TEXT NOT NULL
);
