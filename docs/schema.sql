-- ============================================================================
-- NEST Household Finance Management — Companion PostgreSQL Schema (Production)
-- Implements strict household isolation via Row-Level Security (RLS) and
-- separates financial ownership from member visibility & login access.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE households (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL, -- Use Argon2id or bcrypt (cost >= 12)
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret_encrypted BYTEA,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A family member does NOT require a user_id (tracking-only members allowed)
CREATE TABLE family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  relationship TEXT NOT NULL CHECK (relationship IN ('Self','Father','Mother','Spouse','Child','Sibling','Other')),
  gender TEXT,
  avatar_key TEXT NOT NULL,
  profile_color TEXT,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  login_status TEXT NOT NULL DEFAULT 'none' CHECK (login_status IN ('none','invited','active','suspended')),
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE income_recurring (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES family_members(id),
  source TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  expected_day SMALLINT NOT NULL CHECK (expected_day BETWEEN 1 AND 28),
  start_month CHAR(7) NOT NULL,
  end_month CHAR(7),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','stopped')),
  is_private BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT
);

CREATE TABLE income_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES family_members(id),
  recurring_id UUID REFERENCES income_recurring(id) ON DELETE SET NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('monthly','individual')),
  source TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  entry_date DATE NOT NULL,
  entry_month CHAR(7) NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('expected','received','late','not_received')),
  is_private BOOLEAN NOT NULL DEFAULT TRUE,
  note TEXT
);

CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  paid_by_member_id UUID NOT NULL REFERENCES family_members(id),
  description TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  category TEXT NOT NULL,
  expense_date DATE NOT NULL,
  expense_month CHAR(7) NOT NULL,
  for_scope TEXT NOT NULL CHECK (for_scope IN ('single','multiple','household')),
  for_member_ids UUID[] NOT NULL DEFAULT '{}',
  payment_method TEXT NOT NULL CHECK (payment_method IN ('Cash','Bank / Net Banking','UPI','Card (Debit / Credit)')),
  linked_type TEXT CHECK (linked_type IN ('loan','recurring')),
  linked_id UUID,
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  note TEXT
);

-- Enforce strict tenant isolation at the database level
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE income_recurring ENABLE ROW LEVEL SECURITY;
ALTER TABLE income_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

-- Session variable app.current_household_id is set per verified request
CREATE POLICY household_isolation_expenses ON expenses
  USING (household_id = current_setting('app.current_household_id', true)::uuid);

CREATE POLICY household_isolation_income ON income_entries
  USING (household_id = current_setting('app.current_household_id', true)::uuid);

-- Privileged Action Audit Log
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  actor_member_id UUID REFERENCES family_members(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

