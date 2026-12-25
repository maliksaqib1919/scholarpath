import type { SupabaseClient } from "@supabase/supabase-js";
import scholarshipsSeed from "@/data/scholarships.json";
import universitiesSeed from "@/data/universities.json";
import { DEFAULT_EXAM_REQUIREMENTS } from "@/lib/exam-matcher";
import type {
  AiRoadmapMilestone,
  ApplicationStatus,
  ChancesTier,
  CompetitionLevel,
  DegreeLevel,
  ExamReadiness,
  ExamRequirements,
  ExamScoresMap,
  FundingType,
  ImportantDate,
  OfficialContacts,
  RequiredDocument,
  RequiredExam,
  RoadmapMilestone,
  Scholarship,
  ScholarshipType,
  StepGuidance,
  StudentProfile,
  University,
  UserShortlistEntry,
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

export function normalizeApplicationStatus(raw: unknown): ApplicationStatus {
  const val = String(raw ?? "").trim();
  if (val === "In Progress") return "In Progress";
  if (val === "Submitted") return "Submitted";
  if (val === "Not Started") return "Not Started";
  if (val === "Shortlisted" || val.toUpperCase() === "SHORTLISTED") {
    return "Shortlisted";
  }
  return "Shortlisted";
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
    examScores: parseJsonField<ExamScoresMap>(row.exam_scores, {}),
    profileStrength:
      row.profile_strength !== null && row.profile_strength !== undefined
        ? Number(row.profile_strength)
        : undefined,
  };
}

export function mapProfileToCoreRow(userId: string, profile: StudentProfile) {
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

export function mapProfileToRow(userId: string, profile: StudentProfile) {
  return {
    ...mapProfileToCoreRow(userId, profile),
    exam_scores: profile.examScores ?? {},
  };
}

export function mapScholarshipToCoreRow(s: Scholarship) {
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
    last_verified_date: s.lastVerifiedDate ?? "2026-12-18",
    is_active: true,
  };
}

export function mapScholarshipToRow(s: Scholarship) {
  return {
    ...mapScholarshipToCoreRow(s),
    detailed_overview: s.detailedOverview ?? s.summary,
    acceptance_rate: s.acceptanceRate ?? "~10–15% (Estimated)",
    competition_level: s.competitionLevel ?? "High",
    official_contacts: s.officialContacts ?? null,
    step_by_step_guidance: s.stepByStepGuidance ?? [],
    selection_tips: s.selectionTips ?? [],
    living_cost_coverage: s.livingCostCoverage ?? null,
    exam_requirements: s.examRequirements ?? DEFAULT_EXAM_REQUIREMENTS,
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

function buildFallbackContacts(
  officialUrl: string,
  universityOrBody: string
): OfficialContacts {
  let domain = "official portal";
  let origin = officialUrl;
  try {
    const u = new URL(officialUrl);
    domain = u.hostname;
    origin = u.origin;
  } catch {
    // keep raw
  }
  return {
    official_portal: officialUrl,
    admissions_email: `Use official inquiry form on ${domain}`,
    helpdesk_url: origin,
    international_office_note: `Verify India-specific academic equivalency & deadlines with ${
      universityOrBody || "the International Admissions Office"
    }.`,
  };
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

  const universityOrBody = String(
    row.target_university ?? seedFallback?.universityOrBody ?? ""
  );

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
  const officialUrl = String(
    row.official_url ?? seedFallback?.officialUrl ?? ""
  );

  const rawComp = String(
    row.competition_level ?? seedFallback?.competitionLevel ?? "High"
  );
  const competitionLevel: CompetitionLevel =
    rawComp === "Very High" ||
    rawComp === "Moderate" ||
    rawComp === "Accessible"
      ? rawComp
      : "High";

  const officialContacts = parseJsonField<OfficialContacts>(
    row.official_contacts,
    seedFallback?.officialContacts ??
      buildFallbackContacts(officialUrl, universityOrBody)
  );

  const stepByStepGuidance = parseJsonField<StepGuidance[]>(
    row.step_by_step_guidance,
    seedFallback?.stepByStepGuidance ?? []
  );

  const selectionTips = parseJsonField<string[]>(
    row.selection_tips,
    seedFallback?.selectionTips ?? [
      "Verify passport validity (18+ months) before portal opening.",
      "Tailor your SOP with quantified academic & project outcomes.",
    ]
  );

  const summary =
    seedFallback?.summary ??
    `${country} (${universityOrBody}) · ${String(
      row.annual_stipend_text ?? ""
    )}`;

  return {
    id: String(row.id),
    slug,
    name: String(row.name ?? seedFallback?.name ?? ""),
    shortName: seedFallback?.shortName ?? String(row.name ?? ""),
    country,
    countryCode: countryMeta.code,
    flagEmoji: countryMeta.flag,
    universityOrBody,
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
    summary,
    importantDates,
    requiredExams,
    requiredDocuments: mapRequiredDocuments(
      row.required_documents,
      seedFallback
    ),
    roadmapTimeline,
    officialUrl,
    lastVerifiedDate: row.last_verified_date
      ? String(row.last_verified_date)
      : undefined,
    detailedOverview: String(
      row.detailed_overview ?? seedFallback?.detailedOverview ?? summary
    ),
    acceptanceRate: String(
      row.acceptance_rate ??
        seedFallback?.acceptanceRate ??
        "~10–18% (Estimated)"
    ),
    competitionLevel,
    officialContacts,
    stepByStepGuidance,
    selectionTips,
    livingCostCoverage: String(
      row.living_cost_coverage ??
        seedFallback?.livingCostCoverage ??
        `${String(row.annual_stipend_text ?? "Check portal for living stipend")} · Upfront buffer ~₹${Number(
          row.upfront_buffer_inr ?? 0
        ).toLocaleString("en-IN")}`
    ),
    examRequirements: parseJsonField<ExamRequirements>(
      row.exam_requirements,
      seedFallback?.examRequirements ?? DEFAULT_EXAM_REQUIREMENTS
    ),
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

async function fetchUserAccountRecord(
  supabase: SupabaseClient,
  accountId: string
): Promise<{
  id: string;
  display_name: string;
  profile_data: Record<string, unknown>;
} | null> {
  const { data, error } = await supabase
    .from("user_accounts")
    .select("id, display_name, profile_data")
    .eq("id", accountId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    id: String(data.id),
    display_name: String(data.display_name ?? "Student"),
    profile_data:
      typeof data.profile_data === "object" && data.profile_data !== null
        ? (data.profile_data as Record<string, unknown>)
        : {},
  };
}

export async function getStudentProfile(
  supabase: SupabaseClient,
  userId: string
): Promise<StudentProfile | null> {
  const account = await fetchUserAccountRecord(supabase, userId);
  if (account) {
    const rawProfile = account.profile_data.profile as
      | Partial<StudentProfile>
      | undefined;
    if (!rawProfile || typeof rawProfile.academicPercentage !== "number") {
      return null;
    }
    return {
      fullName: rawProfile.fullName || account.display_name,
      currentEducation:
        rawProfile.currentEducation ?? "Class 12 (CBSE / ISC / State Board)",
      targetLevel:
        rawProfile.targetLevel === "PG" || rawProfile.targetLevel === "PhD"
          ? rawProfile.targetLevel
          : "UG",
      targetField: rawProfile.targetField ?? "CS/AI",
      targetIntake: rawProfile.targetIntake ?? "Sept 2027",
      academicPercentage: Number(rawProfile.academicPercentage ?? 0),
      annualFamilyIncomeINR: Number(rawProfile.annualFamilyIncomeINR ?? 0),
      hasPassport: Boolean(rawProfile.hasPassport),
      examReadiness:
        rawProfile.examReadiness === "Planned" ||
        rawProfile.examReadiness === "Completed"
          ? rawProfile.examReadiness
          : "Not Started",
      examScores: rawProfile.examScores ?? {},
      profileStrength:
        rawProfile.profileStrength ??
        computeProfileStrength(rawProfile as StudentProfile),
    };
  }

  const { data, error } = await supabase
    .from("student_profiles")
    .select("*")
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
  const profileWithStrength: StudentProfile = {
    ...profile,
    profileStrength: computeProfileStrength(profile),
  };

  const account = await fetchUserAccountRecord(supabase, userId);
  if (account) {
    const { error: rpcErr } = await supabase.rpc("update_account_profile", {
      p_id: userId,
      p_profile: profileWithStrength,
    });
    if (!rpcErr) {
      return { error: null };
    }

    const { error: updateErr } = await supabase
      .from("user_accounts")
      .update({
        profile_data: {
          ...account.profile_data,
          profile: profileWithStrength,
        },
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);

    return { error: updateErr ? updateErr.message : null };
  }

  const richRow = mapProfileToRow(userId, profile);
  const { error } = await supabase
    .from("student_profiles")
    .upsert(richRow, { onConflict: "id" });

  if (!error) {
    return { error: null };
  }

  // Graceful fallback if migration 003 hasn't added exam_scores column yet
  if (
    error.message.includes("exam_scores") ||
    error.message.includes("schema cache")
  ) {
    const coreRow = mapProfileToCoreRow(userId, profile);
    const { error: coreErr } = await supabase
      .from("student_profiles")
      .upsert(coreRow, { onConflict: "id" });
    return { error: coreErr ? coreErr.message : null };
  }

  return { error: error.message };
}

export async function fetchScholarships(
  supabase: SupabaseClient
): Promise<{ scholarships: Scholarship[]; error: string | null }> {
  const { data, error } = await supabase
    .from("scholarships")
    .select("*")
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
    .select("*")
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
): Promise<Record<string, UserShortlistEntry>> {
  const account = await fetchUserAccountRecord(supabase, userId);
  if (account) {
    const rawMap = account.profile_data.shortlists as
      | Record<string, Record<string, unknown>>
      | undefined;
    if (!rawMap || typeof rawMap !== "object") {
      return {};
    }
    const result: Record<string, UserShortlistEntry> = {};
    for (const [sid, entry] of Object.entries(rawMap)) {
      if (!entry || typeof entry !== "object") continue;
      result[sid] = {
        status: normalizeApplicationStatus(entry.status),
        completedSteps: normalizeCompletedSteps(entry.completedSteps),
        aiRoadmap: parseJsonField<AiRoadmapMilestone[] | null>(
          entry.aiRoadmap,
          null
        ),
      };
    }
    return result;
  }

  const { data, error } = await supabase
    .from("user_shortlists")
    .select("*")
    .eq("user_id", userId);

  if (error || !data) {
    return {};
  }

  const result: Record<string, UserShortlistEntry> = {};
  for (const row of data as Row[]) {
    const sid = String(row.scholarship_id ?? "");
    if (sid) {
      result[sid] = {
        status: normalizeApplicationStatus(row.status),
        completedSteps: normalizeCompletedSteps(row.completed_steps),
        aiRoadmap: parseJsonField<AiRoadmapMilestone[] | null>(
          row.ai_roadmap,
          null
        ),
      };
    }
  }
  return result;
}

export async function fetchUserShortlistByScholarship(
  supabase: SupabaseClient,
  userId: string,
  scholarshipId: string
): Promise<{
  shortlisted: boolean;
  status: ApplicationStatus;
  completedSteps: Record<string, boolean>;
  aiRoadmap: AiRoadmapMilestone[] | null;
}> {
  const account = await fetchUserAccountRecord(supabase, userId);
  if (account) {
    const rawMap = account.profile_data.shortlists as
      | Record<string, Record<string, unknown>>
      | undefined;
    const entry = rawMap?.[scholarshipId];
    if (!entry) {
      return {
        shortlisted: false,
        status: "Not Started",
        completedSteps: {},
        aiRoadmap: null,
      };
    }
    return {
      shortlisted: true,
      status: normalizeApplicationStatus(entry.status),
      completedSteps: normalizeCompletedSteps(entry.completedSteps),
      aiRoadmap: parseJsonField<AiRoadmapMilestone[] | null>(
        entry.aiRoadmap,
        null
      ),
    };
  }

  const { data, error } = await supabase
    .from("user_shortlists")
    .select("*")
    .eq("user_id", userId)
    .eq("scholarship_id", scholarshipId)
    .maybeSingle();

  if (error || !data) {
    return {
      shortlisted: false,
      status: "Not Started",
      completedSteps: {},
      aiRoadmap: null,
    };
  }

  const row = data as Row;
  return {
    shortlisted: true,
    status: normalizeApplicationStatus(row.status),
    completedSteps: normalizeCompletedSteps(row.completed_steps),
    aiRoadmap: parseJsonField<AiRoadmapMilestone[] | null>(row.ai_roadmap, null),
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
    status?: ApplicationStatus;
    aiRoadmap?: AiRoadmapMilestone[] | null;
  }
): Promise<{ error: string | null }> {
  const account = await fetchUserAccountRecord(supabase, userId);
  if (account) {
    const existingShortlists =
      (account.profile_data.shortlists as Record<string, Record<string, unknown>>) ??
      {};
    const prevEntry = existingShortlists[scholarshipId];
    const nextEntry = {
      status: options?.status ?? prevEntry?.status ?? "Shortlisted",
      completedSteps,
      aiRoadmap:
        options?.aiRoadmap !== undefined
          ? options.aiRoadmap
          : prevEntry?.aiRoadmap ?? null,
      calculatedScore:
        options?.calculatedScore ?? prevEntry?.calculatedScore ?? null,
      chancesLabel: options?.chancesLabel ?? prevEntry?.chancesLabel ?? null,
    };

    const { error: rpcErr } = await supabase.rpc("upsert_account_shortlist", {
      p_id: userId,
      p_scholarship_id: scholarshipId,
      p_entry: nextEntry,
    });
    if (!rpcErr) {
      return { error: null };
    }

    const { error: updateErr } = await supabase
      .from("user_accounts")
      .update({
        profile_data: {
          ...account.profile_data,
          shortlists: {
            ...existingShortlists,
            [scholarshipId]: nextEntry,
          },
        },
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);

    return { error: updateErr ? updateErr.message : null };
  }

  const basePayload = {
    user_id: userId,
    scholarship_id: scholarshipId,
    calculated_score: options?.calculatedScore ?? null,
    chances_label: options?.chancesLabel ?? null,
    status: options?.status ?? "Shortlisted",
    completed_steps: toCompletedStepsArray(completedSteps),
  };

  if (options?.aiRoadmap) {
    const { error: richErr } = await supabase
      .from("user_shortlists")
      .upsert(
        { ...basePayload, ai_roadmap: options.aiRoadmap },
        { onConflict: "user_id,scholarship_id" }
      );
    if (!richErr) return { error: null };
    // Fall back to basePayload if migration 002 hasn't added ai_roadmap column yet
    if (!richErr.message.includes("ai_roadmap")) {
      return { error: richErr.message };
    }
  }

  const { error } = await supabase
    .from("user_shortlists")
    .upsert(basePayload, { onConflict: "user_id,scholarship_id" });

  return { error: error ? error.message : null };
}

export async function removeShortlist(
  supabase: SupabaseClient,
  userId: string,
  scholarshipId: string
): Promise<{ error: string | null }> {
  const account = await fetchUserAccountRecord(supabase, userId);
  if (account) {
    const { error: rpcErr } = await supabase.rpc("remove_account_shortlist", {
      p_id: userId,
      p_scholarship_id: scholarshipId,
    });
    if (!rpcErr) {
      return { error: null };
    }

    const existingShortlists = {
      ...((account.profile_data.shortlists as Record<string, unknown>) ?? {}),
    };
    delete existingShortlists[scholarshipId];
    const { error: updateErr } = await supabase
      .from("user_accounts")
      .update({
        profile_data: {
          ...account.profile_data,
          shortlists: existingShortlists,
        },
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);

    return { error: updateErr ? updateErr.message : null };
  }

  const { error } = await supabase
    .from("user_shortlists")
    .delete()
    .eq("user_id", userId)
    .eq("scholarship_id", scholarshipId);

  return { error: error ? error.message : null };
}

export async function fetchUniversities(
  supabase: SupabaseClient
): Promise<{ universities: University[]; fromFallback: boolean }> {
  try {
    const { data, error } = await supabase
      .from("universities")
      .select("*")
      .order("qs_rank_num", { ascending: true });

    if (!error && data && data.length > 0) {
      return {
        universities: data.map((row) => {
          const r = row as Row;
          return {
            id: String(r.id),
            slug: String(r.slug),
            name: String(r.name),
            country: String(r.country),
            city: String(r.city),
            official_website: String(r.official_website),
            qs_world_ranking: String(r.qs_world_ranking),
            qs_rank_num: Number(r.qs_rank_num ?? 999),
            subject_ranking: String(r.subject_ranking),
            acceptance_rate: String(r.acceptance_rate),
            tuition_fee_range: String(r.tuition_fee_range),
            is_low_tuition: Boolean(r.is_low_tuition),
            avg_starting_package: String(r.avg_starting_package),
            avg_package_inr_lakhs: Number(r.avg_package_inr_lakhs ?? 40),
            placement_rate: String(r.placement_rate),
            top_recruiters: parseJsonField<string[]>(r.top_recruiters, []),
            min_gpa_percent: Number(r.min_gpa_percent ?? 70),
            degree_levels: parseJsonField<DegreeLevel[]>(r.degree_levels, [
              "UG",
              "PG",
            ]),
            exam_requirements: parseJsonField(r.exam_requirements, {
              ielts_min: 6.5,
              toefl_min: 90,
              sat_min: null,
              gre_min: null,
              cents_min: null,
              notes: "",
            }),
            linked_scholarships: parseJsonField<string[]>(
              r.linked_scholarships,
              []
            ),
          };
        }),
        fromFallback: false,
      };
    }
  } catch {
    // Fallback to local universities dataset
  }

  return {
    universities: universitiesSeed as University[],
    fromFallback: true,
  };
}
