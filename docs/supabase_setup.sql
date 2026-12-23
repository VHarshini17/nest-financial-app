-- ============================================================================
-- NEST — Supabase PostgreSQL Schema & Row-Level Security (RLS)
-- Run this once in your NEST Supabase project -> SQL Editor -> New Query
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Households table
CREATE TABLE IF NOT EXISTS public.households (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Household members (links auth.users to a household; tracking-only members have user_id = NULL)
CREATE TABLE IF NOT EXISTS public.household_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  email TEXT,
  name TEXT NOT NULL,
  relationship TEXT NOT NULL DEFAULT 'Self',
  avatar TEXT NOT NULL DEFAULT 'arjun',
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hm_user_id ON public.household_members(user_id);
CREATE INDEX IF NOT EXISTS idx_hm_household_id ON public.household_members(household_id);

-- 3. Persistent household financial state (income, expenses, loans, recurring, savings, members)
CREATE TABLE IF NOT EXISTS public.household_state (
  household_id UUID PRIMARY KEY REFERENCES public.households(id) ON DELETE CASCADE,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Privileged action audit log
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Helper function (SECURITY DEFINER avoids recursive RLS checks)
CREATE OR REPLACE FUNCTION public.is_household_member(hid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.household_members
    WHERE household_id = hid
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_household_admin(hid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.household_members
    WHERE household_id = hid
      AND user_id = auth.uid()
      AND is_admin = TRUE
  );
$$;

-- Enable Row-Level Security on all tables
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Policies for households
DROP POLICY IF EXISTS "Users can view their households" ON public.households;
CREATE POLICY "Users can view their households" ON public.households
  FOR SELECT USING (created_by = auth.uid() OR public.is_household_member(id));

DROP POLICY IF EXISTS "Authenticated users can create households" ON public.households;
CREATE POLICY "Authenticated users can create households" ON public.households
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND created_by = auth.uid());

DROP POLICY IF EXISTS "Admins can update their household" ON public.households;
CREATE POLICY "Admins can update their household" ON public.households
  FOR UPDATE USING (public.is_household_admin(id));

-- Policies for household_members
DROP POLICY IF EXISTS "Members can view household members" ON public.household_members;
CREATE POLICY "Members can view household members" ON public.household_members
  FOR SELECT USING (user_id = auth.uid() OR public.is_household_member(household_id));

DROP POLICY IF EXISTS "Users can insert self or admins add members" ON public.household_members;
CREATE POLICY "Users can insert self or admins add members" ON public.household_members
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND (
      user_id = auth.uid() OR public.is_household_admin(household_id)
    )
  );

DROP POLICY IF EXISTS "Admins can update household members" ON public.household_members;
CREATE POLICY "Admins can update household members" ON public.household_members
  FOR UPDATE USING (public.is_household_admin(household_id) OR user_id = auth.uid());

-- Policies for household_state
DROP POLICY IF EXISTS "Members can read household state" ON public.household_state;
CREATE POLICY "Members can read household state" ON public.household_state
  FOR SELECT USING (public.is_household_member(household_id));

DROP POLICY IF EXISTS "Members can insert household state" ON public.household_state;
CREATE POLICY "Members can insert household state" ON public.household_state
  FOR INSERT WITH CHECK (public.is_household_member(household_id));

DROP POLICY IF EXISTS "Members can update household state" ON public.household_state;
CREATE POLICY "Members can update household state" ON public.household_state
  FOR UPDATE USING (public.is_household_member(household_id));

DROP POLICY IF EXISTS "Admins can delete household state" ON public.household_state;
CREATE POLICY "Admins can delete household state" ON public.household_state
  FOR DELETE USING (public.is_household_admin(household_id));

-- Policies for audit_logs
DROP POLICY IF EXISTS "Members can view audit logs" ON public.audit_logs;
CREATE POLICY "Members can view audit logs" ON public.audit_logs
  FOR SELECT USING (public.is_household_member(household_id));

DROP POLICY IF EXISTS "Members can insert audit logs" ON public.audit_logs;
CREATE POLICY "Members can insert audit logs" ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_household_member(household_id));
