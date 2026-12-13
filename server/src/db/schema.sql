-- FYP Debate Panel schema. Safe to run many times (IF NOT EXISTS everywhere).

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,          -- always stored in lower case
  password_hash TEXT NOT NULL,                 -- bcrypt hash, never the password
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS debates (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_debate_id UUID REFERENCES debates(id) ON DELETE SET NULL,  -- set when "Improve and re-run"
  title            TEXT NOT NULL,
  problem          TEXT NOT NULL,
  target_users     TEXT NOT NULL,
  tech_stack       TEXT NOT NULL,
  domain           TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'running'
                   CHECK (status IN ('running','completed','failed','interrupted')),
  total_score      INT CHECK (total_score BETWEEN 0 AND 100),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS debates_user_created_idx ON debates (user_id, created_at DESC);

-- Added later (safe to re-run). The project PDF a student attached: only its file name and the
-- brief the panel read are kept, never the file. tech_stack and problem may be '' since then:
-- "not decided yet", and "the PDF explains it".
ALTER TABLE debates ADD COLUMN IF NOT EXISTS document_name  TEXT;
ALTER TABLE debates ADD COLUMN IF NOT EXISTS document_brief TEXT;

-- At most one running debate per user, enforced by the database itself
-- (a second simultaneous POST fails with a unique violation, which the API turns into 409).
CREATE UNIQUE INDEX IF NOT EXISTS debates_one_running_per_user
  ON debates (user_id) WHERE status = 'running';

CREATE TABLE IF NOT EXISTS messages (
  id         BIGSERIAL PRIMARY KEY,
  debate_id  UUID NOT NULL REFERENCES debates(id) ON DELETE CASCADE,
  round      INT NOT NULL,
  seq        INT NOT NULL,
  agent_key  TEXT NOT NULL,              -- advocate | skeptic | engineer
  provider   TEXT NOT NULL,              -- gemini | groq | openrouter | mock
  model      TEXT,
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (debate_id, seq)
);

CREATE TABLE IF NOT EXISTS verdicts (
  debate_id       UUID PRIMARY KEY REFERENCES debates(id) ON DELETE CASCADE,
  advantages      JSONB NOT NULL,
  disadvantages   JSONB NOT NULL,
  why_consider    JSONB NOT NULL,
  why_not         JSONB NOT NULL,
  improvements    JSONB NOT NULL,        -- [{title, detail, impact}]
  category_scores JSONB NOT NULL,        -- {originality:{score,max,reason}, ...}
  summary         TEXT NOT NULL,
  fyp_label       TEXT NOT NULL,
  total_score     INT NOT NULL CHECK (total_score BETWEEN 0 AND 100),
  provider        TEXT,
  model           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Added later (safe to re-run). The evidence wall: what each speech pinned, conceded or
-- challenged ({kind, ...}, see services/evidence.js), and Titan's ruling on each exhibit.
ALTER TABLE messages ADD COLUMN IF NOT EXISTS evidence JSONB;
ALTER TABLE verdicts ADD COLUMN IF NOT EXISTS rulings  JSONB;  -- [{letter, agentKey, text, status, ruling, reason}]

CREATE TABLE IF NOT EXISTS provider_usage (
  day      DATE NOT NULL,
  provider TEXT NOT NULL,
  calls    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, provider)
);

-- Debates a user deleted on the day they ran them. Only a number, no content: it keeps the
-- daily limit honest (deleting a debate must not give the slot back).
CREATE TABLE IF NOT EXISTS deleted_usage (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day     DATE NOT NULL,
  debates INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
