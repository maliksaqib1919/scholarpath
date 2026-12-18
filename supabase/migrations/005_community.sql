-- Migration 005: ScholarPath Community (Posts, Comments, Upvotes + RLS + Starter Seed)
-- Run in Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  author_badge TEXT NOT NULL DEFAULT 'Student',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'Admit / Result',
      'Scholarship Tips',
      'SOP & CV Review',
      'Exam Prep',
      'Visa & Finance',
      'Doubts'
    )
  ),
  country_tag TEXT,
  upvotes_count INTEGER NOT NULL DEFAULT 0,
  comments_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_upvotes (
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, user_id)
);

-- Indexes for feed sorting & lookups
CREATE INDEX IF NOT EXISTS idx_community_posts_created_at ON community_posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_posts_upvotes ON community_posts(upvotes_count DESC);
CREATE INDEX IF NOT EXISTS idx_community_comments_post_id ON community_comments(post_id, created_at ASC);

-- Trigger functions to keep upvotes_count and comments_count accurate atomically
CREATE OR REPLACE FUNCTION public.sync_post_upvotes_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE community_posts
      SET upvotes_count = upvotes_count + 1
      WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE community_posts
      SET upvotes_count = GREATEST(0, upvotes_count - 1)
      WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_community_upvotes_count ON community_upvotes;
CREATE TRIGGER trg_community_upvotes_count
AFTER INSERT OR DELETE ON community_upvotes
FOR EACH ROW EXECUTE FUNCTION public.sync_post_upvotes_count();

CREATE OR REPLACE FUNCTION public.sync_post_comments_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE community_posts
      SET comments_count = comments_count + 1
      WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE community_posts
      SET comments_count = GREATEST(0, comments_count - 1)
      WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_community_comments_count ON community_comments;
CREATE TRIGGER trg_community_comments_count
AFTER INSERT OR DELETE ON community_comments
FOR EACH ROW EXECUTE FUNCTION public.sync_post_comments_count();

-- Row Level Security
ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_upvotes ENABLE ROW LEVEL SECURITY;

-- community_posts policies
DROP POLICY IF EXISTS "Authenticated read community_posts" ON community_posts;
CREATE POLICY "Authenticated read community_posts"
  ON community_posts FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated insert community_posts" ON community_posts;
CREATE POLICY "Authenticated insert community_posts"
  ON community_posts FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Owner or admin delete community_posts" ON community_posts;
CREATE POLICY "Owner or admin delete community_posts"
  ON community_posts FOR DELETE
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'saqibff887@gmail.com'
  );

-- community_comments policies
DROP POLICY IF EXISTS "Authenticated read community_comments" ON community_comments;
CREATE POLICY "Authenticated read community_comments"
  ON community_comments FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated insert community_comments" ON community_comments;
CREATE POLICY "Authenticated insert community_comments"
  ON community_comments FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Owner or admin delete community_comments" ON community_comments;
CREATE POLICY "Owner or admin delete community_comments"
  ON community_comments FOR DELETE
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'saqibff887@gmail.com'
  );

-- community_upvotes policies
DROP POLICY IF EXISTS "Authenticated read community_upvotes" ON community_upvotes;
CREATE POLICY "Authenticated read community_upvotes"
  ON community_upvotes FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated insert community_upvotes" ON community_upvotes;
CREATE POLICY "Authenticated insert community_upvotes"
  ON community_upvotes FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Owner delete community_upvotes" ON community_upvotes;
CREATE POLICY "Owner delete community_upvotes"
  ON community_upvotes FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- Starter Seed Posts (idempotent via fixed UUIDs)
INSERT INTO community_posts (id, user_id, author_name, author_badge, title, content, category, country_tag, upvotes_count, comments_count, created_at)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    NULL,
    'Rohan Kulkarni',
    'UG Admit',
    'Got Sapienza Applied CS & AI + LAZIO DiSCo DSU (~€7,072/yr) — Full Breakdown',
    'Sharing my timeline from CBSE Class 12 (86%) to Sapienza Rome! Scored 41/50 on CEnT-S in March and submitted my Tehsildar Family Income Certificate + parents'' ITR after MEA Apostille and Italian translation. Key tip: keep ~₹2.7L liquid upfront because the first DSU stipend tranche lands in November/December after you submit your Italian IBAN and rent contract.',
    'Admit / Result',
    'Italy',
    24,
    2,
    NOW() - INTERVAL '5 days'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    NULL,
    'Ananya Verma',
    'PG Scholar',
    'DAAD Germany + APS India Checklist: Don''t Wait Until September',
    'If you are targeting TU Munich or RWTH Aachen for Fall, apply for your APS India certificate at least 8–10 weeks before university portals close. Having your DigiLocker/official university marksheets verified early saves huge stress. Also, for DAAD EPOS, your 2 years of work experience letters must clearly state full-time dates and responsibilities on company letterhead.',
    'Scholarship Tips',
    'Germany',
    19,
    1,
    NOW() - INTERVAL '4 days'
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    NULL,
    'Kabir Malhotra',
    'PG Applicant',
    'How I jumped from 6.5 to 7.5 Band in IELTS + 318 GRE in 5 Weeks',
    'For IELTS Writing Task 2, focus on clear paragraph topic sentences and zero memorized templates—Cambridge official tests 16–19 are plenty. For GRE Quant (167Q), GregMat''s timed mini-sections + error log helped me eliminate silly traps. Happy to share my daily schedule if anyone needs it!',
    'Exam Prep',
    'USA',
    16,
    1,
    NOW() - INTERVAL '3 days'
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    NULL,
    'Meera Nair',
    'PG Admit',
    'ETH Zurich ESOP & TU Delft CV Format: Quantify Every Bullet',
    'European admissions committees prefer a clean tabular CV (Europass-inspired, 1–2 pages) with explicit Indian CGPA/percentage context and CEFR language levels. Instead of writing "Built an ML project", write "Trained a ResNet classifier on 12k medical images, improving F1 by 8.4%". Used ScholarPath''s CV Builder and got shortlisted at TU Delft!',
    'SOP & CV Review',
    'Netherlands',
    14,
    0,
    NOW() - INTERVAL '2 days'
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    NULL,
    'Malik Saqib',
    'Admin',
    'German Blocked Account (€11,904) vs Full Scholarships — Upfront INR Reality Check',
    'Many Indian students assume "free German public tuition" means ₹0 upfront. Remember that unless you hold a full-stipend award like DAAD/Heinrich Böll, the German student visa requires ~€11,904 (~₹10.9L) in a Blocked Account (Expatrio/Coracle). If your budget is under ₹3L upfront, compare Italy DSU (~₹2.75L buffer), Stipendium Hungaricum (~₹1.25L), and Türkiye Bursları (~₹45k)!',
    'Visa & Finance',
    'Germany',
    29,
    1,
    NOW() - INTERVAL '1 day'
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    NULL,
    'Zoya Khan',
    'UG Applicant',
    'Doubt: Can Class 12 students apply to Stipendium Hungaricum with predicted grades?',
    'My CBSE Class 12 board exams finish in March 2027, whereas the Stipendium Hungaricum DreamApply deadline is 15 Jan 2027. Can I upload my Class 10 + Class 11 marksheets and a school-signed predicted transcript now and submit the final board certificate later?',
    'Doubts',
    'Hungary',
    11,
    1,
    NOW() - INTERVAL '8 hours'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO community_comments (id, post_id, user_id, author_name, content, created_at)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111101',
    NULL,
    'Aditi Rao',
    'Congrats Rohan! Did you go through CIMEA or the Italian Embassy Declaration of Value (DoV) for your Class 12 CBSE certificate?',
    NOW() - INTERVAL '4 days'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111101',
    NULL,
    'Rohan Kulkarni',
    'I used CIMEA Statement of Comparability & Verification—super fast (around 3 weeks) and accepted smoothly by Sapienza + VFS!',
    NOW() - INTERVAL '3 days'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111102',
    NULL,
    'Siddharth Jain',
    'Super helpful reminder on APS timelines—took mine 7 weeks in peak season.',
    NOW() - INTERVAL '3 days'
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    '11111111-1111-4111-8111-111111111103',
    NULL,
    'Pranav Iyer',
    'Did you use official ETS mock tests or Manhattan for GRE Quant practice?',
    NOW() - INTERVAL '2 days'
  ),
  (
    '22222222-2222-4222-8222-222222222205',
    '11111111-1111-4111-8111-111111111105',
    NULL,
    'Neha Kapoor',
    'Crystal clear breakdown! Hungary and Italy DSU were way more realistic for my family budget.',
    NOW() - INTERVAL '18 hours'
  ),
  (
    '22222222-2222-4222-8222-222222222206',
    '11111111-1111-4111-8111-111111111106',
    NULL,
    'Malik Saqib',
    'Yes! Upload Class 10 + 11 marksheets, pre-board/predicted transcript, and a signed declaration that final CBSE results will be uploaded by August 1.',
    NOW() - INTERVAL '5 hours'
  )
ON CONFLICT (id) DO NOTHING;
