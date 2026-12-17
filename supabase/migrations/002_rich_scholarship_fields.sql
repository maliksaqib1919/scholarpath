-- Migration 002: Rich Scholarship Fields & AI Roadmap Support
-- Run in Supabase SQL Editor before running the backfill/seed script.

ALTER TABLE scholarships
  ADD COLUMN IF NOT EXISTS detailed_overview TEXT,
  ADD COLUMN IF NOT EXISTS acceptance_rate TEXT,
  ADD COLUMN IF NOT EXISTS competition_level TEXT,
  ADD COLUMN IF NOT EXISTS official_contacts JSONB,
  ADD COLUMN IF NOT EXISTS step_by_step_guidance JSONB,
  ADD COLUMN IF NOT EXISTS selection_tips JSONB,
  ADD COLUMN IF NOT EXISTS living_cost_coverage TEXT;

-- Ensure required_documents is JSONB (safely converts existing TEXT[] column if needed)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'scholarships'
      AND column_name = 'required_documents'
      AND data_type = 'ARRAY'
  ) THEN
    ALTER TABLE scholarships
      ALTER COLUMN required_documents TYPE JSONB
      USING to_jsonb(required_documents);
  ELSE
    ALTER TABLE scholarships
      ADD COLUMN IF NOT EXISTS required_documents JSONB DEFAULT '[]'::jsonb;
  END IF;
END $$;

-- Add check constraint on competition_level if not already present
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'scholarships_competition_level_check'
  ) THEN
    ALTER TABLE scholarships
      ADD CONSTRAINT scholarships_competition_level_check
      CHECK (
        competition_level IS NULL OR
        competition_level IN ('Very High', 'High', 'Moderate', 'Accessible')
      );
  END IF;
END $$;

-- Optional column on user_shortlists for persisting generated AI roadmaps
ALTER TABLE user_shortlists
  ADD COLUMN IF NOT EXISTS ai_roadmap JSONB;
