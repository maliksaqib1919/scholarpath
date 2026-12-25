-- Migration 006: Frictionless Name + Permanent Unique Username Accounts
-- Run in Supabase SQL Editor to enable passwordless username accounts, cross-device
-- profile_data persistence, and community linking without requiring email login.

-- 1. Permanent Username Accounts Table
CREATE TABLE IF NOT EXISTS user_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  profile_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT user_accounts_username_format CHECK (username ~ '^[a-z0-9_]{3,32}$')
);

CREATE INDEX IF NOT EXISTS idx_user_accounts_username
  ON user_accounts (username);

-- Prevent changing username after creation so usernames remain permanent
CREATE OR REPLACE FUNCTION prevent_username_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.username IS DISTINCT FROM OLD.username THEN
    RAISE EXCEPTION 'Permanent username cannot be modified once created.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_username_change ON user_accounts;
CREATE TRIGGER trg_prevent_username_change
  BEFORE UPDATE ON user_accounts
  FOR EACH ROW
  EXECUTE FUNCTION prevent_username_change();

-- Atomic JSONB helpers for profile_data updates (prevents concurrent overwrite races)
CREATE OR REPLACE FUNCTION update_account_profile(p_id UUID, p_profile JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE user_accounts
  SET
    profile_data = jsonb_set(COALESCE(profile_data, '{}'::jsonb), '{profile}', COALESCE(p_profile, '{}'::jsonb), true),
    updated_at = NOW()
  WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION upsert_account_shortlist(
  p_id UUID,
  p_scholarship_id TEXT,
  p_entry JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE user_accounts
  SET
    profile_data = jsonb_set(
      jsonb_set(COALESCE(profile_data, '{}'::jsonb), '{shortlists}', COALESCE(profile_data->'shortlists', '{}'::jsonb), true),
      ARRAY['shortlists', p_scholarship_id],
      COALESCE(p_entry, '{}'::jsonb),
      true
    ),
    updated_at = NOW()
  WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION remove_account_shortlist(
  p_id UUID,
  p_scholarship_id TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE user_accounts
  SET
    profile_data = jsonb_set(
      COALESCE(profile_data, '{}'::jsonb),
      '{shortlists}',
      COALESCE(profile_data->'shortlists', '{}'::jsonb) - p_scholarship_id,
      true
    ),
    updated_at = NOW()
  WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION update_account_cv(p_id UUID, p_cv JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE user_accounts
  SET
    profile_data = jsonb_set(COALESCE(profile_data, '{}'::jsonb), '{cv}', COALESCE(p_cv, '{}'::jsonb), true),
    updated_at = NOW()
  WHERE id = p_id;
END;
$$;

-- RLS for user_accounts (anon + authenticated students can lookup/create/update their profile_data)
ALTER TABLE user_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_accounts_select_all" ON user_accounts;
CREATE POLICY "user_accounts_select_all"
  ON user_accounts FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "user_accounts_insert_all" ON user_accounts;
CREATE POLICY "user_accounts_insert_all"
  ON user_accounts FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "user_accounts_update_all" ON user_accounts;
CREATE POLICY "user_accounts_update_all"
  ON user_accounts FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON user_accounts TO anon, authenticated;
GRANT EXECUTE ON FUNCTION update_account_profile(UUID, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION upsert_account_shortlist(UUID, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION remove_account_shortlist(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION update_account_cv(UUID, JSONB) TO anon, authenticated;

-- 2. Link Community tables to username accounts (backwards-compatible with existing posts)
DO $$
BEGIN
  IF to_regclass('public.community_posts') IS NOT NULL THEN
    ALTER TABLE community_posts
      ADD COLUMN IF NOT EXISTS user_account_id UUID REFERENCES user_accounts(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS author_username TEXT;
    ALTER TABLE community_posts DROP CONSTRAINT IF EXISTS community_posts_user_id_fkey;

    DROP POLICY IF EXISTS "Authenticated users can view community posts" ON community_posts;
    DROP POLICY IF EXISTS "community_posts_select_all" ON community_posts;
    CREATE POLICY "community_posts_select_all"
      ON community_posts FOR SELECT
      TO anon, authenticated
      USING (true);

    DROP POLICY IF EXISTS "Authenticated users can create own community posts" ON community_posts;
    DROP POLICY IF EXISTS "community_posts_insert_all" ON community_posts;
    CREATE POLICY "community_posts_insert_all"
      ON community_posts FOR INSERT
      TO anon, authenticated
      WITH CHECK (true);

    DROP POLICY IF EXISTS "Authors or admin can delete community posts" ON community_posts;
    DROP POLICY IF EXISTS "community_posts_delete_policy" ON community_posts;
    CREATE POLICY "community_posts_delete_policy"
      ON community_posts FOR DELETE
      TO anon, authenticated
      USING (
        user_account_id IS NOT NULL
        OR user_id = (select auth.uid())
        OR LOWER(COALESCE((select auth.jwt()) ->> 'email', '')) = 'saqibff887@gmail.com'
      );

    GRANT SELECT, INSERT, DELETE ON community_posts TO anon, authenticated;
  END IF;

  IF to_regclass('public.community_comments') IS NOT NULL THEN
    ALTER TABLE community_comments
      ADD COLUMN IF NOT EXISTS user_account_id UUID REFERENCES user_accounts(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS author_username TEXT;
    ALTER TABLE community_comments DROP CONSTRAINT IF EXISTS community_comments_user_id_fkey;

    DROP POLICY IF EXISTS "Authenticated users can view community comments" ON community_comments;
    DROP POLICY IF EXISTS "community_comments_select_all" ON community_comments;
    CREATE POLICY "community_comments_select_all"
      ON community_comments FOR SELECT
      TO anon, authenticated
      USING (true);

    DROP POLICY IF EXISTS "Authenticated users can create own community comments" ON community_comments;
    DROP POLICY IF EXISTS "community_comments_insert_all" ON community_comments;
    CREATE POLICY "community_comments_insert_all"
      ON community_comments FOR INSERT
      TO anon, authenticated
      WITH CHECK (true);

    DROP POLICY IF EXISTS "Authors or admin can delete community comments" ON community_comments;
    DROP POLICY IF EXISTS "community_comments_delete_policy" ON community_comments;
    CREATE POLICY "community_comments_delete_policy"
      ON community_comments FOR DELETE
      TO anon, authenticated
      USING (
        user_account_id IS NOT NULL
        OR user_id = (select auth.uid())
        OR LOWER(COALESCE((select auth.jwt()) ->> 'email', '')) = 'saqibff887@gmail.com'
      );

    GRANT SELECT, INSERT, DELETE ON community_comments TO anon, authenticated;
  END IF;

  IF to_regclass('public.community_upvotes') IS NOT NULL THEN
    ALTER TABLE community_upvotes
      ADD COLUMN IF NOT EXISTS user_account_id UUID REFERENCES user_accounts(id) ON DELETE SET NULL;
    ALTER TABLE community_upvotes DROP CONSTRAINT IF EXISTS community_upvotes_user_id_fkey;

    DROP POLICY IF EXISTS "Authenticated users can view upvotes" ON community_upvotes;
    DROP POLICY IF EXISTS "community_upvotes_select_all" ON community_upvotes;
    CREATE POLICY "community_upvotes_select_all"
      ON community_upvotes FOR SELECT
      TO anon, authenticated
      USING (true);

    DROP POLICY IF EXISTS "Authenticated users can add own upvotes" ON community_upvotes;
    DROP POLICY IF EXISTS "community_upvotes_insert_all" ON community_upvotes;
    CREATE POLICY "community_upvotes_insert_all"
      ON community_upvotes FOR INSERT
      TO anon, authenticated
      WITH CHECK (true);

    DROP POLICY IF EXISTS "Authenticated users can remove own upvotes" ON community_upvotes;
    DROP POLICY IF EXISTS "community_upvotes_delete_all" ON community_upvotes;
    CREATE POLICY "community_upvotes_delete_all"
      ON community_upvotes FOR DELETE
      TO anon, authenticated
      USING (true);

    GRANT SELECT, INSERT, DELETE ON community_upvotes TO anon, authenticated;
  END IF;
END $$;

-- Ensure scholarships and universities remain readable by username-based (anon) sessions
DO $$
BEGIN
  IF to_regclass('public.scholarships') IS NOT NULL THEN
    GRANT SELECT ON scholarships TO anon, authenticated;
  END IF;
  IF to_regclass('public.universities') IS NOT NULL THEN
    GRANT SELECT ON universities TO anon, authenticated;
  END IF;
END $$;
