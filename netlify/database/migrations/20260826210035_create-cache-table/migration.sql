CREATE TABLE IF NOT EXISTS cache (
  canonical_url TEXT PRIMARY KEY,
  tombstone_text TEXT NOT NULL,
  embed JSONB NOT NULL,
  fact_check_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
