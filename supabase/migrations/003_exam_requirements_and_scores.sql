-- Migration 003: Exam Requirements & Student Exam Scores
-- Run in Supabase SQL Editor to persist exam_requirements and exam_scores in Postgres.

ALTER TABLE scholarships
  ADD COLUMN IF NOT EXISTS exam_requirements JSONB;

ALTER TABLE student_profiles
  ADD COLUMN IF NOT EXISTS exam_scores JSONB DEFAULT '{}'::jsonb;
