-- Migration 004: Global Universities Dataset Table
-- Run in Supabase SQL Editor, then run: node scripts/backfill-universities.mjs

CREATE TABLE IF NOT EXISTS universities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  city TEXT NOT NULL,
  official_website TEXT NOT NULL,
  qs_world_ranking TEXT NOT NULL,
  qs_rank_num INTEGER NOT NULL,
  subject_ranking TEXT NOT NULL,
  acceptance_rate TEXT NOT NULL,
  tuition_fee_range TEXT NOT NULL,
  is_low_tuition BOOLEAN DEFAULT FALSE,
  avg_starting_package TEXT NOT NULL,
  avg_package_inr_lakhs NUMERIC(6,2) NOT NULL,
  placement_rate TEXT NOT NULL,
  top_recruiters TEXT[] NOT NULL,
  min_gpa_percent NUMERIC(5,2) NOT NULL,
  degree_levels TEXT[] NOT NULL,
  exam_requirements JSONB NOT NULL,
  linked_scholarships TEXT[] NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE universities ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'universities' AND policyname = 'Public read access for universities'
  ) THEN
    CREATE POLICY "Public read access for universities"
      ON universities FOR SELECT
      TO anon, authenticated
      USING (true);
  END IF;
END $$;
