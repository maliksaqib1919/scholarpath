import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal(rootDir) {
  const envPath = path.join(rootDir, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function toDbRow(s) {
  return {
    slug: s.slug || s.id,
    name: s.name,
    country: s.country,
    target_university: s.universityOrBody,
    level: s.degreeLevels?.[0] ?? "UG",
    scholarship_type: s.scholarshipType ?? "MERIT_BASED",
    min_percentage: s.minPercentage,
    avg_selected_percentage: s.avgSelectedPercentage ?? 80,
    max_income_inr: s.maxFamilyIncomeINR ?? null,
    passport_required_for_exam: s.passportRequiredForExam ?? true,
    application_fee_inr: s.applicationFeeINR ?? 0,
    tuition_waiver_percent: s.tuitionWaiverPercent ?? 100,
    annual_stipend_text: s.annualStipendSummary,
    upfront_buffer_inr: s.upfrontBufferINR ?? 0,
    other_benefits: s.otherBenefits ?? [],
    required_exams: s.requiredExams ?? [],
    important_dates: s.importantDates ?? [],
    required_documents: (s.requiredDocuments ?? []).map((doc) =>
      typeof doc === "string"
        ? doc
        : doc.indiaTip
        ? `${doc.title} — ${doc.indiaTip}`
        : doc.title
    ),
    roadmap_steps: s.roadmapTimeline ?? [],
    official_url: s.officialUrl,
    last_verified_date: s.lastVerifiedDate ?? "2026-12-18",
    is_active: true,
    detailed_overview: s.detailedOverview ?? s.summary,
    acceptance_rate: s.acceptanceRate ?? "~10–15% (Estimated)",
    competition_level: s.competitionLevel ?? "High",
    official_contacts: s.officialContacts ?? null,
    step_by_step_guidance: s.stepByStepGuidance ?? [],
    selection_tips: s.selectionTips ?? [],
    living_cost_coverage: s.livingCostCoverage ?? null,
    exam_requirements: s.examRequirements ?? null,
  };
}

async function main() {
  const rootDir = process.cwd();
  loadEnvLocal(rootDir);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase URL or Key in .env.local");
    process.exit(1);
  }

  const dataPath = path.join(rootDir, "data", "scholarships.json");
  const scholarships = JSON.parse(fs.readFileSync(dataPath, "utf8"));
  const rows = scholarships.map(toDbRow);

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });

  const { data, error } = await supabase
    .from("scholarships")
    .upsert(rows, { onConflict: "slug" })
    .select("id, slug");

  if (error) {
    console.error("Backfill error:", error.message);
    if (error.message.includes("column") && error.message.includes("schema cache")) {
      console.error(
        "Tip: Run supabase/migrations/002_rich_scholarship_fields.sql in Supabase SQL Editor first."
      );
    }
    process.exit(1);
  }

  console.log(`Successfully backfilled/upserted ${data?.length ?? rows.length} scholarships.`);
}

main();
