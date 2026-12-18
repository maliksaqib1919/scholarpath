# ScholarPath — AI-Powered Global Scholarship & University Advisor

**Live Demo:** [scholarpath-oufo.vercel.app](https://scholarpath-oufo.vercel.app)

ScholarPath is a full-stack web application that helps students discover global scholarships, evaluate realistic admission chances, compare funding options, build country-specific academic CVs, and get hands-free multilingual AI guidance.

## Key Features

- **74+ Enriched Global Scholarships:** Covers UG, PG, and PhD programs across Europe, UK, USA, Canada, Australia, and Asia with acceptance rates, living cost coverage, step-by-step guidance, tickable document checklists, and verified official contacts.
- **AI Suggested Priority & Exam-Score Engine:** Dynamically calculates match scores and priority tiers (`Must Apply`, `Strong Match`, `Dream / Reach`, `Safe Backup`) based on academic profile and exam scores (IELTS, TOEFL, DET, SAT, GRE, GMAT, GATE, CEnT-S).
- **Side-by-Side Comparison (`/compare`):** Compare 2–4 scholarships simultaneously with an on-demand Gemini AI Best-Pick Verdict.
- **Colleges & ROI Matcher (`/universities`):** Categorizes global universities into Safe, Target, and Dream tiers with QS World Rankings, average starting packages, placement rates, and top recruiters.
- **University-Specific CV Builder (`/cv-builder`):** Generates admission-ready academic CVs formatted to country standards (Europass/Tabular for Europe, 1-Page ATS/Research for US/Canada, Academic for UK/Australia) with live A4 preview and PDF download.
- **Multilingual Voice & Chat AI Assistant:** Dedicated per-scholarship AI counselor supporting **English, Hinglish, Hindi, Punjabi, and Bengali** via Web Speech API + Gemini AI.
- **AI-Designed Personalized Roadmap:** Generates custom month-by-month/week-by-week application timelines based on current date and target deadline.
- **ScholarPath Community (`/community`):** Supabase-backed student forum for sharing admits, SOP/CV tips, exam prep, and doubts with upvotes and real-time comments.
- **Role-Protected Admin Panel (`/admin`):** Secure scholarship management restricted to the admin account.

## Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS
- **Backend & Database:** Supabase (PostgreSQL, Auth, Row Level Security)
- **AI & Voice:** Google Gemini API (`gemini-2.5-flash`), Web Speech API (`SpeechRecognition` & `speechSynthesis`)
- **Deployment:** Vercel

## Run Locally

1. **Clone the repository**
   ```bash
   git clone [https://github.com/maliksaqib1919/scholarpath.git](https://github.com/maliksaqib1919/scholarpath.git)
   cd scholarpath
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   Create a `.env.local` file in the root directory:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   GEMINI_API_KEY=your_gemini_api_key
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

## Author

**Malik Saqib**
- GitHub: [@maliksaqib1919](https://github.com/maliksaqib1919)
- LinkedIn: [Malik Saqib](https://www.linkedin.com/in/malik-saqib-6856982a0)
cd /Users/maliksaqib/Downloads/scholarpath && pbpaste > README.md && git add README.md && git commit -m "Update README with full project documentation" && git push
