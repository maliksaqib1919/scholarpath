import { StudentProfile } from "./types";

const PROFILE_KEY = "scholarpath_student_profile_v1";
const DOCS_KEY_PREFIX = "scholarpath_docs_checklist_v1_";
const EXAM_SCORES_KEY_PREFIX = "scholarpath_exam_scores_v1_";

export function loadLocalExamScores(
  userId: string
): StudentProfile["examScores"] {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(
      `${EXAM_SCORES_KEY_PREFIX}${userId}`
    );
    if (!raw) return {};
    return JSON.parse(raw) as StudentProfile["examScores"];
  } catch {
    return {};
  }
}

export function saveLocalExamScores(
  userId: string,
  scores: StudentProfile["examScores"]
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${EXAM_SCORES_KEY_PREFIX}${userId}`,
      JSON.stringify(scores ?? {})
    );
  } catch {
    // Ignore
  }
}

export const DEFAULT_SAMPLE_PROFILE: StudentProfile = {
  fullName: "Aarav Sharma",
  currentEducation: "Class 12 (CBSE / ISC / State Board)",
  targetLevel: "UG",
  targetField: "CS/AI",
  targetIntake: "Sept 2027",
  academicPercentage: 84,
  annualFamilyIncomeINR: 650000,
  hasPassport: false,
  examReadiness: "Planned",
};

export function loadStudentProfile(): StudentProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudentProfile>;
    if (
      (parsed.targetLevel !== "UG" &&
        parsed.targetLevel !== "PG" &&
        parsed.targetLevel !== "PhD") ||
      typeof parsed.academicPercentage !== "number" ||
      typeof parsed.annualFamilyIncomeINR !== "number"
    ) {
      return null;
    }
    return {
      currentEducation:
        parsed.currentEducation ?? DEFAULT_SAMPLE_PROFILE.currentEducation,
      targetLevel: parsed.targetLevel,
      targetField: parsed.targetField ?? DEFAULT_SAMPLE_PROFILE.targetField,
      targetIntake: parsed.targetIntake ?? DEFAULT_SAMPLE_PROFILE.targetIntake,
      academicPercentage: parsed.academicPercentage,
      annualFamilyIncomeINR: parsed.annualFamilyIncomeINR,
      hasPassport: Boolean(parsed.hasPassport),
      examReadiness: parsed.examReadiness ?? "Not Started",
    };
  } catch {
    return null;
  }
}

export function saveStudentProfile(profile: StudentProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in Phase 1 mock persistence
  }
}

export function clearStudentProfile(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PROFILE_KEY);
  } catch {
    // Ignore
  }
}

export function loadCheckedDocuments(scholarshipId: string): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(`${DOCS_KEY_PREFIX}${scholarshipId}`);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, boolean>;
  } catch {
    return {};
  }
}

export function saveCheckedDocuments(
  scholarshipId: string,
  state: Record<string, boolean>
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${DOCS_KEY_PREFIX}${scholarshipId}`,
      JSON.stringify(state)
    );
  } catch {
    // Ignore
  }
}
