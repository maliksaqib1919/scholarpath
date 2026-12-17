# ScholarPath

Overseas Scholarship Roadmap & Eligibility Finder for Indian students (Next.js App Router + Tailwind CSS + Supabase).

## Phase 2 Features
- **Supabase Auth (`/login` & `/auth/callback`)**: Email + password Sign In / Sign Up, middleware session refresh (`middleware.ts`), route protection, and Navbar Logout.
- **Supabase Client Helpers (`lib/supabase/`)**: Browser client (`client.ts`), Server Component / Route Handler client (`server.ts`), and Next.js 15 session middleware (`middleware.ts`) supporting `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- **Database Persistence (`lib/supabase/db.ts`)**:
  - `student_profiles`: Onboarding form upserts the logged-in student's profile; returning users with a saved profile auto-load `/dashboard` (with `Edit Profile` linking to `/?edit=1`).
  - `scholarships`: Seeded via `POST /api/seed` from `data/scholarships.json`; Dashboard and Roadmap views read scholarships from Supabase.
  - `user_shortlists`: Persists saved/shortlisted scholarships and interactive `checked_documents` checklist checkboxes across refreshes.
- **2-Layer Matching Engine (`lib/matching-engine.ts`)**: Hard filters (degree level, min %, max income for need-based, Missing Passport urgent blocker) + weighted chances score (`High` / `Medium` / `Low`).

## Local Development

1. Ensure `.env.local` has:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_publishable_or_anon_key
   ```
   *(Optional: set `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` if `scholarships` RLS blocks authenticated inserts during `/api/seed`.)*

2. Install dependencies & start dev server:
   ```bash
   npm install
   npm run dev
   ```

3. Seed the `scholarships` table once:
   ```bash
   curl -X POST http://localhost:3000/api/seed
   ```
   (Or click **Seed Scholarships Now** on `/dashboard` if the table is empty.)
