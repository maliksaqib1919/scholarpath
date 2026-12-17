import type { DegreeLevel, ScholarshipType } from "@/lib/types";

export interface RawScholarshipInput {
  slug?: unknown;
  name?: unknown;
  country?: unknown;
  target_university?: unknown;
  level?: unknown;
  scholarship_type?: unknown;
  min_percentage?: unknown;
  avg_selected_percentage?: unknown;
  max_income_inr?: unknown;
  passport_required_for_exam?: unknown;
  application_fee_inr?: unknown;
  tuition_waiver_percent?: unknown;
  annual_stipend_text?: unknown;
  upfront_buffer_inr?: unknown;
  other_benefits?: unknown;
  required_exams?: unknown;
  important_dates?: unknown;
  required_documents?: unknown;
  roadmap_steps?: unknown;
  official_url?: unknown;
  last_verified_date?: unknown;
  is_active?: unknown;
}

export interface NormalizedScholarshipRow {
  slug: string;
  name: string;
  country: string;
  target_university: string | null;
  level: DegreeLevel;
  scholarship_type: ScholarshipType;
  min_percentage: number;
  avg_selected_percentage: number;
  max_income_inr: number | null;
  passport_required_for_exam: boolean;
  application_fee_inr: number;
  tuition_waiver_percent: number;
  annual_stipend_text: string | null;
  upfront_buffer_inr: number;
  other_benefits: string[];
  required_exams: Array<{
    name: string;
    requirement: string;
    mandatory: boolean;
    notes: string;
  }>;
  important_dates: Array<{
    label: string;
    date: string;
    statusNote?: string;
  }>;
  required_documents: string[];
  roadmap_steps: Array<{
    month: string;
    title: string;
    phase: "Preparation" | "Application" | "Assessment" | "Visa & Travel";
    tasks: string[];
  }>;
  official_url: string;
  last_verified_date: string;
  is_active: boolean;
}

export interface ParsedPreviewRow {
  rowIndex: number;
  raw: RawScholarshipInput;
  normalized: NormalizedScholarshipRow | null;
  errors: string[];
  missingFields: string[];
}

const VALID_LEVELS = new Set<string>(["UG", "PG", "PhD"]);
const VALID_TYPES = new Set<string>(["NEED_BASED", "MERIT_BASED", "HYBRID"]);

function toNumberOr(val: unknown, fallback: number): number {
  if (val === null || val === undefined || val === "") return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function toNullableInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function toBooleanOr(val: unknown, fallback: boolean): boolean {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") {
    const lower = val.trim().toLowerCase();
    if (lower === "true" || lower === "1" || lower === "yes") return true;
    if (lower === "false" || lower === "0" || lower === "no") return false;
  }
  return fallback;
}

function toStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((v) => String(v).trim()).filter(Boolean);
        }
      } catch {
        // Fallback to delimiter split
      }
    }
    const delimiter = trimmed.includes("|") ? "|" : ";";
    return trimmed
      .split(delimiter)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function toJsonArray<T>(val: unknown, fallback: T[]): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === "string" && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed as T[];
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function validateAndNormalizeRow(
  raw: RawScholarshipInput,
  rowIndex: number
): ParsedPreviewRow {
  const missingFields: string[] = [];
  const errors: string[] = [];

  const slug = String(raw.slug ?? "").trim();
  const name = String(raw.name ?? "").trim();
  const country = String(raw.country ?? "").trim();
  const level = String(raw.level ?? "").trim();
  const scholarshipType = String(raw.scholarship_type ?? "").trim().toUpperCase();
  const officialUrl = String(raw.official_url ?? "").trim();

  if (!slug) missingFields.push("slug");
  if (!name) missingFields.push("name");
  if (!country) missingFields.push("country");
  if (!level) missingFields.push("level");
  if (!scholarshipType) missingFields.push("scholarship_type");
  if (!officialUrl) missingFields.push("official_url");

  if (missingFields.length > 0) {
    errors.push(`Missing required fields: ${missingFields.join(", ")}`);
  }

  if (level && !VALID_LEVELS.has(level)) {
    errors.push(`Invalid level "${level}" (must be UG, PG, or PhD)`);
  }

  if (scholarshipType && !VALID_TYPES.has(scholarshipType)) {
    errors.push(
      `Invalid scholarship_type "${scholarshipType}" (must be NEED_BASED, MERIT_BASED, or HYBRID)`
    );
  }

  if (officialUrl && !/^https?:\/\//i.test(officialUrl)) {
    errors.push(`official_url must start with http:// or https://`);
  }

  if (errors.length > 0) {
    return { rowIndex, raw, normalized: null, errors, missingFields };
  }

  const today = new Date().toISOString().slice(0, 10);
  const lastVerifiedRaw = String(raw.last_verified_date ?? "").trim();
  const lastVerifiedDate = /^\d{4}-\d{2}-\d{2}$/.test(lastVerifiedRaw)
    ? lastVerifiedRaw
    : today;

  const defaultDocs = [
    "Valid Indian Passport (18+ months validity) — Mandatory for portal & visa filing.",
    "Official Academic Marksheets & Transcripts — Obtain MEA Apostille where required.",
    "Statement of Purpose & 2 Letters of Recommendation — Tailor to host program.",
  ];

  const defaultExams = [
    {
      name: "English Proficiency (IELTS / TOEFL / MOI)",
      requirement: "IELTS 6.0–6.5+",
      mandatory: true,
      notes: "Check if Indian Medium of Instruction (MOI) certificate is accepted.",
    },
  ];

  const defaultDates = [
    {
      label: "Application Window",
      date: "Check Official Portal",
      statusNote: "Verify current 2027 cycle deadlines on official website",
    },
  ];

  const defaultRoadmap: NormalizedScholarshipRow["roadmap_steps"] = [
    {
      month: "Preparation",
      title: "Passport, Transcripts & Language Test",
      phase: "Preparation",
      tasks: [
        "Verify passport validity and collect academic transcripts.",
        "Complete required language/entrance tests.",
      ],
    },
    {
      month: "Application",
      title: "Submit Online Application",
      phase: "Application",
      tasks: [
        "Prepare SOP, LORs, and financial documents if need-based.",
        "Submit application before official portal deadline.",
      ],
    },
  ];

  const parsedDocs = toStringArray(raw.required_documents);
  const parsedExams = toJsonArray(raw.required_exams, defaultExams);
  const parsedDates = toJsonArray(raw.important_dates, defaultDates);
  const parsedRoadmap = toJsonArray(raw.roadmap_steps, defaultRoadmap);

  const normalized: NormalizedScholarshipRow = {
    slug,
    name,
    country,
    target_university: raw.target_university
      ? String(raw.target_university).trim() || null
      : null,
    level: level as DegreeLevel,
    scholarship_type: scholarshipType as ScholarshipType,
    min_percentage: toNumberOr(raw.min_percentage, 60),
    avg_selected_percentage: toNumberOr(raw.avg_selected_percentage, 80),
    max_income_inr: toNullableInt(raw.max_income_inr),
    passport_required_for_exam: toBooleanOr(
      raw.passport_required_for_exam,
      true
    ),
    application_fee_inr: Math.round(toNumberOr(raw.application_fee_inr, 0)),
    tuition_waiver_percent: Math.round(
      toNumberOr(raw.tuition_waiver_percent, 100)
    ),
    annual_stipend_text: raw.annual_stipend_text
      ? String(raw.annual_stipend_text).trim() || null
      : null,
    upfront_buffer_inr: Math.round(toNumberOr(raw.upfront_buffer_inr, 0)),
    other_benefits: toStringArray(raw.other_benefits),
    required_exams: parsedExams.length > 0 ? parsedExams : defaultExams,
    important_dates: parsedDates.length > 0 ? parsedDates : defaultDates,
    required_documents: parsedDocs.length > 0 ? parsedDocs : defaultDocs,
    roadmap_steps: parsedRoadmap.length > 0 ? parsedRoadmap : defaultRoadmap,
    official_url: officialUrl,
    last_verified_date: lastVerifiedDate,
    is_active: toBooleanOr(raw.is_active, true),
  };

  return { rowIndex, raw, normalized, errors: [], missingFields: [] };
}

/**
 * RFC-4180 CSV parser supporting quoted commas, newlines, and escaped quotes.
 */
export function parseCsvRecords(csvText: string): RawScholarshipInput[] {
  const rows: string[][] = [];
  let currentField = "";
  let currentRow: string[] = [];
  let inQuotes = false;

  const text = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!text) return [];

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\n") {
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.trim() !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField);
  if (currentRow.some((cell) => cell.trim() !== "")) {
    rows.push(currentRow);
  }

  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  const records: RawScholarshipInput[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      if (header) {
        obj[header] = row[idx]?.trim() ?? "";
      }
    });
    records.push(obj as RawScholarshipInput);
  }

  return records;
}

export function parseBulkInput(rawText: string): {
  format: "json" | "csv";
  rows: ParsedPreviewRow[];
  parseError: string | null;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { format: "json", rows: [], parseError: null };
  }

  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      return {
        format: "json",
        rows: list.map((item, idx) =>
          validateAndNormalizeRow((item ?? {}) as RawScholarshipInput, idx + 1)
        ),
        parseError: null,
      };
    } catch (err) {
      return {
        format: "json",
        rows: [],
        parseError:
          err instanceof Error ? `Invalid JSON: ${err.message}` : "Invalid JSON",
      };
    }
  }

  const csvRecords = parseCsvRecords(trimmed);
  if (csvRecords.length === 0) {
    return {
      format: "csv",
      rows: [],
      parseError:
        "Could not parse input as JSON array or CSV (requires header row + at least 1 data row).",
    };
  }

  return {
    format: "csv",
    rows: csvRecords.map((item, idx) => validateAndNormalizeRow(item, idx + 1)),
    parseError: null,
  };
}

export const SAMPLE_JSON_TEMPLATE: NormalizedScholarshipRow[] = [
  {
    slug: "sample-daad-stem-pg",
    name: "Sample DAAD STEM Master's Scholarship",
    country: "Germany",
    target_university: "TU Munich / RWTH Aachen",
    level: "PG",
    scholarship_type: "MERIT_BASED",
    min_percentage: 75,
    avg_selected_percentage: 86,
    max_income_inr: null,
    passport_required_for_exam: true,
    application_fee_inr: 0,
    tuition_waiver_percent: 100,
    annual_stipend_text: "€992/mo + Travel + Insurance",
    upfront_buffer_inr: 95000,
    other_benefits: [
      "100% tuition-free public German Master's plus €992/month living allowance.",
      "Includes APS India fee, IELTS, and initial buffer before first DAAD payout.",
    ],
    required_exams: [
      {
        name: "IELTS Academic + APS India",
        requirement: "IELTS 6.5+ & APS Certificate",
        mandatory: true,
        notes: "APS verification is mandatory for Indian applicants.",
      },
    ],
    important_dates: [
      {
        label: "Application Portal Opens",
        date: "Jun 2027",
        statusNote: "Prepare APS & LORs early",
      },
      {
        label: "Application Deadline",
        date: "30 Sep 2027",
        statusNote: "Submit before cutoff",
      },
    ],
    required_documents: [
      "Valid Indian Passport — Mandatory for APS & visa filing.",
      "Bachelor's Transcripts & Degree — Obtain APS India certificate.",
      "Statement of Purpose & 2 LORs — Highlight academic/work impact.",
      "IELTS 6.5+ Score Report — Required for English-taught programs.",
    ],
    roadmap_steps: [
      {
        month: "Jun – Jul 2027",
        title: "APS Verification & IELTS",
        phase: "Preparation",
        tasks: ["Apply for APS India certificate", "Complete IELTS 6.5+"],
      },
      {
        month: "Aug – Sep 2027",
        title: "Submit DAAD & University Dossiers",
        phase: "Application",
        tasks: ["Upload SOP, LORs, and transcripts on DAAD portal"],
      },
    ],
    official_url: "https://www.daad.de/en/",
    last_verified_date: "2026-12-18",
    is_active: true,
  },
  {
    slug: "sample-italy-need-ug",
    name: "Sample Regional DSU Need-Based Grant (UG)",
    country: "Italy",
    target_university: "University of Bologna",
    level: "UG",
    scholarship_type: "NEED_BASED",
    min_percentage: 60,
    avg_selected_percentage: 78,
    max_income_inr: 2000000,
    passport_required_for_exam: true,
    application_fee_inr: 2700,
    tuition_waiver_percent: 100,
    annual_stipend_text: "~€6,500/yr + Free Meals",
    upfront_buffer_inr: 250000,
    other_benefits: [
      "Full tuition exemption plus ~€6,500/year living stipend based on ISEE Parificato.",
      "Covers CEnT-S/TOLC, apostille, Type-D visa, and initial 45 days in Bologna.",
    ],
    required_exams: [
      {
        name: "SAT / TOLC + IELTS",
        requirement: "SAT 1200+ or TOLC + IELTS 6.0",
        mandatory: true,
        notes: "Required for English-taught Bachelor's admission.",
      },
    ],
    important_dates: [
      {
        label: "DSU Call Deadline",
        date: "Mid Jul 2027",
        statusNote: "Submit CAF-certified ISEE Parificato",
      },
    ],
    required_documents: [
      "Valid Indian Passport — Needed for Universitaly and visa.",
      "Class 12 Marksheet — MEA Apostille + Italian DoV/CIMEA.",
      "Tehsildar Income Certificate — Apostilled & translated for ISEE Parificato.",
      "SAT / TOLC & IELTS Score Reports — For university pre-selection.",
    ],
    roadmap_steps: [
      {
        month: "Jan – Mar 2027",
        title: "Entrance Exam & Pre-Selection",
        phase: "Preparation",
        tasks: ["Take SAT/TOLC & IELTS", "Submit University of Bologna application"],
      },
      {
        month: "May – Jul 2027",
        title: "Apostille, ISEE & DSU Submission",
        phase: "Application",
        tasks: ["Legalize income docs", "Submit ER.GO / DSU application"],
      },
    ],
    official_url: "https://www.er-go.it/",
    last_verified_date: "2026-12-18",
    is_active: true,
  },
];
