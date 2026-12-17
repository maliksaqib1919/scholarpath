import type { SupabaseClient } from "@supabase/supabase-js";
import scholarshipsSeed from "@/data/scholarships.json";
import type {
  ChancesTier,
  DegreeLevel,
  ExamReadiness,
  FundingType,
  ImportantDate,
  RequiredDocument,
  RequiredExam,
  RoadmapMilestone,
  Scholarship,
  ScholarshipType,
  StudentProfile,
} from "@/lib/types";

type Row = Record<string, unknown>;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SEED_BY_SLUG = new Map(
  (scholarshipsSeed as Scholarship[]).map((s) => [s.slug || s.id, s])
);

const COUNTRY_META: Record<string, { code: string; flag: string }> = {
  italy: { code: "IT", flag: "🇮🇹" },
  germany: { code: "DE", flag: "🇩🇪" },
  france: { code: "FR", flag: "🇫🇷" },
  hungary: { code: "HU", flag: "🇭🇺" },
  netherlands: { code: "NL", flag: "🇳🇱" },
  sweden: { code: "SE", flag: "🇸🇪" },
  switzerland: { code: "CH", flag: "🇨🇭" },
  ireland: { code: "IE", flag: "🇮🇪" },
  poland: { code: "PL", flag: "🇵🇱" },
  austria: { code: "AT", flag: "🇦🇹" },
  uk: { code: "GB", flag: "🇬🇧" },
  "united kingdom": { code: "GB", flag: "🇬🇧" },
  usa: { code: "US", flag: "🇺🇸" },
  "united states": { code: "US", flag: "🇺🇸" },
  canada: { code: "CA", flag: "🇨🇦" },
  australia: { code: "AU", flag: "🇦🇺" },
  "new zealand": { code: "NZ", flag: "🇳🇿" },
  japan: { code: "JP", flag: "🇯🇵" },
  "south korea": { code: "KR", flag: "🇰🇷" },
  china: { code: "CN", flag: "🇨🇳" },
  singapore: { code: "SG", flag: "🇸🇬" },
  taiwan: { code: "TW", flag: "🇹🇼" },
  türkiye: { code: "TR", flag: "🇹🇷" },
  turkiye: { code: "TR", flag: "🇹🇷" },
  turkey: { code: "TR", flag: "🇹🇷" },
  uae: { code: "AE", flag: "🇦🇪" },
  "saudi arabia": { code: "SA", flag: "🇸🇦" },
};

function parseJsonField<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

export function computeProfileStrength(profile: StudentProfile): number {
  const academicsPart =
    Math.max(0, Math.min(100, profile.academicPercentage)) * 0.5;
  const passportPart = profile.hasPassport ? 20 : 0;
  const examPart =
    profile.examReadiness === "Completed"
      ? 30
      : profile.examReadiness === "Planned"
      ? 18
      : 5;
  return Math.max(
    0,
    Math.min(100, Math.round(academicsPart + passportPart + examPart))
  );
}

export function mapRowToProfile(row: Row): StudentProfile {
  const rawLevel = String(row.target_level ?? "UG");
  const targetLevel: DegreeLevel =
    rawLevel === "PG" || rawLevel === "PhD" ? rawLevel : "UG";

  const rawReadiness = String(row.exams_status ?? "Not Started");
  const examReadiness: ExamReadiness =
    rawReadiness === "Planned" || rawReadiness === "Completed"
      ? rawReadiness
      : "Not Started";

  return {
    fullName: row.full_name ? String(row.full_name) : undefined,
    currentEducation: String(
      row.current_education ?? "Class 12 (CBSE / ISC / State Board)"
    ),
    targetLevel,
    targetField: String(row.target_field ?? "CS/AI"),
    targetIntake: String(row.target_intake ?? "Sept 2027"),
    academicPercentage: Number(row.percentage ?? 0),
    annualFamilyIncomeINR: Number(row.family_income_inr ?? 0),
    hasPassport: Boolean(row.has_passport ?? false),
    examReadiness,
    profileStrength:
      row.profile_strength !== null && row.profile_strength !== undefined
        ? Number(row.profile_strength)
        : undefined,
  };
}

export function mapProfileToRow(userId: string, profile: StudentProfile) {
  return {
    id: userId,
    full_name: profile.fullName?.trim() || null,
    current_education: profile.currentEducation,
    target_level: profile.targetLevel,
    target_field: profile.targetField,
    target_intake: profile.targetIntake,
    percentage: profile.academicPercentage,
    family_income_inr: profile.annualFamilyIncomeINR,
    has_passport: profile.hasPassport,
    exams_status: profile.examReadiness,
    profile_strength: computeProfileStrength(profile),
  };
}

export function mapScholarshipToRow(s: Scholarship) {
  const slug = s.slug || s.id;
  const level: DegreeLevel = s.degreeLevels[0] ?? "UG";
  const scholarshipType: ScholarshipType =
    s.scholarshipType ??
    (s.fundingType === "need-based"
      ? "NEED_BASED"
      : s.fundingType === "hybrid"
      ? "HYBRID"
      : "MERIT_BASED");

  const applicationFeeINR =
    s.applicationFeeINR ?? (s.id === "lazio-disco-dsu" ? 2700 : 0);

  const otherBenefits =
    s.otherBenefits && s.otherBenefits.length > 0
      ? s.otherBenefits
      : [s.stipendDetails, s.upfrontBufferBreakdown].filter(Boolean);

  return {
    slug,
    name: s.name,
    country: s.country,
    target_university: s.universityOrBody,
    level,
    scholarship_type: scholarshipType,
    min_percentage: s.minPercentage,
    avg_selected_percentage:
      s.avgSelectedPercentage ?? Math.min(92, s.minPercentage + 15),
    max_income_inr: s.maxFamilyIncomeINR,
    passport_required_for_exam: s.passportRequiredForExam ?? true,
    application_fee_inr: applicationFeeINR,
    tuition_waiver_percent: s.tuitionWaiverPercent,
    annual_stipend_text: s.annualStipendSummary,
    upfront_buffer_inr: s.upfrontBufferINR,
    other_benefits: otherBenefits,
    required_exams: s.requiredExams,
    important_dates: s.importantDates,
    required_documents: s.requiredDocuments.map((doc) =>
      doc.indiaTip ? `${doc.title} — ${doc.indiaTip}` : doc.title
    ),
    roadmap_steps: s.roadmapTimeline,
    official_url: s.officialUrl,
    last_verified_date: s.lastVerifiedDate ?? "2026-12-17",
    is_active: true,
  };
}

function mapRequiredDocuments(
  rawDocs: unknown,
  seedFallback?: Scholarship
): RequiredDocument[] {
  const docsArray = parseJsonField<unknown[]>(rawDocs, []);
  if (docsArray.length === 0 && seedFallback) {
    return seedFallback.requiredDocuments;
  }

  return docsArray.map((item, idx) => {
    if (typeof item === "object" && item !== null) {
      const obj = item as Partial<RequiredDocument>;
      return {
        id: obj.id ?? `doc-${idx}`,
        title: obj.title ?? "Required Document",
        category: obj.category ?? "Application",
        indiaTip: obj.indiaTip ?? "",
        critical: obj.critical,
      };
    }

    const text = String(item);
    const seedDoc = seedFallback?.requiredDocuments[idx];
    const [rawTitle, rawTip] = text.split(" — ");
    const title = rawTitle?.trim() || text;
    const isPassport = title.toLowerCase().includes("passport");

    return {
      id: seedDoc?.id ?? `doc-${idx}`,
      title,
      category:
        seedDoc?.category ??
        (isPassport
          ? "Identity"
          : title.toLowerCase().includes("income") ||
            title.toLowerCase().includes("itr")
          ? "Financial"
          : title.toLowerCase().includes("marksheet") ||
            title.toLowerCase().includes("transcript")
          ? "Academic"
          : "Application"),
      indiaTip:
        rawTip?.trim() ||
        seedDoc?.indiaTip ||
        "Keep scanned PDF and original copy ready for verification.",
      critical: seedDoc?.critical ?? isPassport,
    };
  });
}

export function mapRowToScholarship(row: Row): Scholarship {
  const slug = String(row.slug ?? row.id ?? "");
  const seedFallback = SEED_BY_SLUG.get(slug);

  const rawType = String(row.scholarship_type ?? "MERIT_BASED").toUpperCase();
  const scholarshipType: ScholarshipType =
    rawType === "NEED_BASED"
      ? "NEED_BASED"
      : rawType === "HYBRID"
      ? "HYBRID"
      : "MERIT_BASED";
  const fundingType: FundingType =
    scholarshipType === "NEED_BASED"
      ? "need-based"
      : scholarshipType === "HYBRID"
      ? "hybrid"
      : "merit-based";

  const rawLevel = String(row.level ?? "UG");
  const level: DegreeLevel =
    rawLevel === "PG" || rawLevel === "PhD" ? rawLevel : "UG";

  const country = String(row.country ?? seedFallback?.country ?? "");
  const countryMeta = COUNTRY_META[country.toLowerCase()] ?? {
    code: seedFallback?.countryCode ?? "GL",
    flag: seedFallback?.flagEmoji ?? "🎓",
  };

  const requiredExams = parseJsonField<RequiredExam[]>(
    row.required_exams,
    seedFallback?.requiredExams ?? []
  );
  const importantDates = parseJsonField<ImportantDate[]>(
    row.important_dates,
    seedFallback?.importantDates ?? []
  );
  const roadmapTimeline = parseJsonField<RoadmapMilestone[]>(
    row.roadmap_steps,
    seedFallback?.roadmapTimeline ?? []
  );
  const otherBenefits = parseJsonField<string[]>(row.other_benefits, []);

  const appFeeINR = Number(row.application_fee_inr ?? 0);
  const applicationFeeLabel =
    seedFallback?.applicationFeeLabel ??
    (appFeeINR === 0
      ? "₹0 fee (Free portal)"
      : `~₹${appFeeINR.toLocaleString("en-IN")} portal fee`);

  const primaryExamLabel =
    seedFallback?.primaryExamLabel ??
    (requiredExams[0]?.name || "See exam details");
  const requiresMandatoryExam =
    seedFallback?.requiresMandatoryExam ??
    requiredExams.some((exam) => exam.mandatory);

  const deadlineLabel =
    seedFallback?.deadlineLabel ??
    (importantDates[1]?.date ||
      importantDates[0]?.date ||
      "Check important dates");

  const maxIncomeRaw = row.max_income_inr;

  return {
    id: String(row.id),
    slug,
    name: String(row.name ?? seedFallback?.name ?? ""),
    shortName: seedFallback?.shortName ?? String(row.name ?? ""),
    country,
    countryCode: countryMeta.code,
    flagEmoji: countryMeta.flag,
    universityOrBody: String(
      row.target_university ?? seedFallback?.universityOrBody ?? ""
    ),
    scholarshipType,
    fundingType,
    degreeLevels: [level],
    supportedFields: seedFallback?.supportedFields ?? ["All"],
    targetIntakes: seedFallback?.targetIntakes ?? ["Sept 2027", "Sept 2028"],
    tuitionWaiverPercent: Number(row.tuition_waiver_percent ?? 100),
    applicationFeeINR: appFeeINR,
    applicationFeeLabel,
    annualStipendSummary: String(
      row.annual_stipend_text ?? seedFallback?.annualStipendSummary ?? ""
    ),
    stipendDetails:
      otherBenefits[0] ??
      seedFallback?.stipendDetails ??
      String(row.annual_stipend_text ?? ""),
    otherBenefits,
    upfrontBufferINR: Number(row.upfront_buffer_inr ?? 0),
    upfrontBufferBreakdown:
      otherBenefits[1] ??
      seedFallback?.upfrontBufferBreakdown ??
      "Covers visa fees, document legalization/apostille, flight, and initial arrival buffer.",
    minPercentage: Number(row.min_percentage ?? 60),
    avgSelectedPercentage:
      row.avg_selected_percentage !== null &&
      row.avg_selected_percentage !== undefined
        ? Number(row.avg_selected_percentage)
        : undefined,
    maxFamilyIncomeINR:
      maxIncomeRaw === null || maxIncomeRaw === undefined
        ? null
        : Number(maxIncomeRaw),
    passportRequiredForExam:
      row.passport_required_for_exam !== undefined
        ? Boolean(row.passport_required_for_exam)
        : true,
    primaryExamLabel,
    requiresMandatoryExam,
    deadlineLabel,
    summary:
      seedFallback?.summary ??
      `${country} (${String(row.target_university ?? "")}) · ${String(
        row.annual_stipend_text ?? ""
      )}`,
    importantDates,
    requiredExams,
    requiredDocuments: mapRequiredDocuments(
      row.required_documents,
      seedFallback
    ),
    roadmapTimeline,
    officialUrl: String(row.official_url ?? seedFallback?.officialUrl ?? ""),
    lastVerifiedDate: row.last_verified_date
      ? String(row.last_verified_date)
      : undefined,
  };
}

export function normalizeCompletedSteps(
  raw: unknown
): Record<string, boolean> {
  if (!raw) return {};
  const parsed = parseJsonField<unknown>(raw, []);
  if (Array.isArray(parsed)) {
    const map: Record<string, boolean> = {};
    for (const item of parsed) {
      if (typeof item === "string") {
        map[item] = true;
      }
    }
    return map;
  }
  if (typeof parsed === "object" && parsed !== null) {
    const map: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      map[k] = Boolean(v);
    }
    return map;
  }
  return {};
}

export function toCompletedStepsArray(
  checked: Record<string, boolean>
): string[] {
  return Object.entries(checked)
    .filter(([, isChecked]) => Boolean(isChecked))
    .map(([docId]) => docId);
}

export async function getStudentProfile(
  supabase: SupabaseClient,
  userId: string
): Promise<StudentProfile | null> {
  const { data, error } = await supabase
    .from("student_profiles")
    .select(
      "id, full_name, current_education, target_level, target_field, target_intake, percentage, family_income_inr, has_passport, exams_status, profile_strength"
    )
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return mapRowToProfile(data as Row);
}

export async function upsertStudentProfile(
  supabase: SupabaseClient,
  userId: string,
  profile: StudentProfile
): Promise<{ error: string | null }> {
  const row = mapProfileToRow(userId, profile);
  const { error } = await supabase
    .from("student_profiles")
    .upsert(row, { onConflict: "id" });

  return { error: error ? error.message : null };
}

const SCHOLARSHIP_SELECT_COLUMNS =
  "id, slug, name, country, target_university, level, scholarship_type, min_percentage, avg_selected_percentage, max_income_inr, passport_required_for_exam, application_fee_inr, tuition_waiver_percent, annual_stipend_text, upfront_buffer_inr, other_benefits, required_exams, important_dates, required_documents, roadmap_steps, official_url, last_verified_date, is_active, created_at";

export async function fetchScholarships(
  supabase: SupabaseClient
): Promise<{ scholarships: Scholarship[]; error: string | null }> {
  const { data, error } = await supabase
    .from("scholarships")
    .select(SCHOLARSHIP_SELECT_COLUMNS)
    .eq("is_active", true)
    .order("upfront_buffer_inr", { ascending: true });

  if (error) {
    return { scholarships: [], error: error.message };
  }

  const scholarships = (data ?? []).map((row) =>
    mapRowToScholarship(row as Row)
  );
  return { scholarships, error: null };
}

export async function fetchScholarshipByIdOrSlug(
  supabase: SupabaseClient,
  idOrSlug: string
): Promise<{ scholarship: Scholarship | null; error: string | null }> {
  const isUuid = UUID_REGEX.test(idOrSlug);
  const query = supabase
    .from("scholarships")
    .select(SCHOLARSHIP_SELECT_COLUMNS)
    .eq("is_active", true);

  const { data, error } = isUuid
    ? await query.eq("id", idOrSlug).maybeSingle()
    : await query.eq("slug", idOrSlug).maybeSingle();

  if (error) {
    return { scholarship: null, error: error.message };
  }

  return {
    scholarship: data ? mapRowToScholarship(data as Row) : null,
    error: null,
  };
}

export async function fetchUserShortlists(
  supabase: SupabaseClient,
  userId: string
): Promise<Record<string, Record<string, boolean>>> {
  const { data, error } = await supabase
    .from("user_shortlists")
    .select("scholarship_id, completed_steps")
    .eq("user_id", userId);

  if (error || !data) {
    return {};
  }

  const result: Record<string, Record<string, boolean>> = {};
  for (const row of data as Row[]) {
    const sid = String(row.scholarship_id ?? "");
    if (sid) {
      result[sid] = normalizeCompletedSteps(row.completed_steps);
    }
  }
  return result;
}

export async function fetchUserShortlistByScholarship(
  supabase: SupabaseClient,
  userId: string,
  scholarshipId: string
): Promise<{ shortlisted: boolean; completedSteps: Record<string, boolean> }> {
  const { data, error } = await supabase
    .from("user_shortlists")
    .select("scholarship_id, completed_steps")
    .eq("user_id", userId)
    .eq("scholarship_id", scholarshipId)
    .maybeSingle();

  if (error || !data) {
    return { shortlisted: false, completedSteps: {} };
  }

  return {
    shortlisted: true,
    completedSteps: normalizeCompletedSteps((data as Row).completed_steps),
  };
}

export async function saveShortlist(
  supabase: SupabaseClient,
  userId: string,
  scholarshipId: string,
  completedSteps: Record<string, boolean>,
  options?: {
    calculatedScore?: number;
    chancesLabel?: ChancesTier;
  }
): Promise<{ error: string | null }> {
  const payload = {
    user_id: userId,
    scholarship_id: scholarshipId,
    calculated_score: options?.calculatedScore ?? null,
    chances_label: options?.chancesLabel ?? null,
    status: "SHORTLISTED",
    completed_steps: toCompletedStepsArray(completedSteps),
  };

  const { error } = await supabase
    .from("user_shortlists")
    .upsert(payload, { onConflict: "user_id,scholarship_id" });

  return { error: error ? error.message : null };
}

export async function removeShortlist(
  supabase: SupabaseClient,
  userId: string,
  scholarshipId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("user_shortlists")
    .delete()
    .eq("user_id", userId)
    .eq("scholarship_id", scholarshipId);

  return { error: error ? error.message : null };
}
