import scholarshipsData from "@/data/scholarships.json";
import { formatINR } from "./format";
import {
  ChancesTier,
  MatchResult,
  Scholarship,
  ScoreBreakdown,
  StudentProfile,
} from "./types";

const SCHOLARSHIPS = scholarshipsData as Scholarship[];

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function computeIncomeScore(
  profile: StudentProfile,
  scholarship: Scholarship
): number {
  const income = Math.max(0, profile.annualFamilyIncomeINR);
  const sType = scholarship.scholarshipType;

  if (
    (sType === "NEED_BASED" || sType === "HYBRID") &&
    scholarship.maxFamilyIncomeINR !== null
  ) {
    const cap = scholarship.maxFamilyIncomeINR;
    if (income > cap) {
      const excessRatio = (income - cap) / cap;
      return clamp(Math.round(25 - excessRatio * 25), 0, 25);
    }
    const ratio = income / cap;
    return clamp(Math.round(100 - ratio * 35), 60, 100);
  }

  // Merit-based (or Hybrid without explicit cap): evaluates upfront buffer comfort
  const buffer = scholarship.upfrontBufferINR;
  if (buffer <= 50000) return 90;
  if (income >= buffer * 3) return 90;
  if (income >= buffer * 1.5) return 75;
  return 60;
}

function computeExamScore(
  profile: StudentProfile,
  scholarship: Scholarship
): number {
  if (profile.examReadiness === "Completed") {
    return 95;
  }
  if (profile.examReadiness === "Planned") {
    return scholarship.requiresMandatoryExam ? 68 : 78;
  }
  return scholarship.requiresMandatoryExam ? 28 : 52;
}

function computeAcademicsScore(
  profile: StudentProfile,
  scholarship: Scholarship
): number {
  const pct = clamp(profile.academicPercentage, 0, 100);
  const minPct = scholarship.minPercentage;

  if (pct < minPct) {
    const deficit = minPct - pct;
    return clamp(Math.round(45 - deficit * 2.2), 0, 45);
  }

  const headroom = Math.max(1, 95 - minPct);
  const progress = Math.min(1, (pct - minPct) / headroom);
  return clamp(Math.round(62 + progress * 38), 62, 100);
}

function computeProfileScore(
  profile: StudentProfile,
  scholarship: Scholarship
): number {
  let score = 40;

  const normalizedField = profile.targetField.trim().toLowerCase();
  const fieldSupported =
    scholarship.supportedFields.includes("All") ||
    scholarship.supportedFields.some(
      (f) => f.toLowerCase() === normalizedField
    );
  score += fieldSupported ? 25 : 10;

  if (scholarship.targetIntakes.includes(profile.targetIntake)) {
    score += 15;
  } else {
    score += 5;
  }

  score += profile.hasPassport ? 15 : 4;

  if (
    (profile.targetLevel === "UG" &&
      (profile.currentEducation.includes("12") ||
        profile.currentEducation.includes("Gap"))) ||
    (profile.targetLevel !== "UG" &&
      (profile.currentEducation.includes("Undergraduate") ||
        profile.currentEducation.includes("Bachelor")))
  ) {
    score += 5;
  }

  return clamp(score, 0, 100);
}

function deriveChancesTier(score: number, eligible: boolean): ChancesTier {
  if (!eligible) return "Low";
  if (score >= 75) return "High";
  if (score >= 50) return "Medium";
  return "Low";
}

export function getAllScholarships(): Scholarship[] {
  return SCHOLARSHIPS;
}

export function getScholarshipById(id: string): Scholarship | undefined {
  return SCHOLARSHIPS.find((item) => item.id === id || item.slug === id);
}

export function evaluateScholarship(
  profile: StudentProfile,
  scholarship: Scholarship
): MatchResult {
  const hardFilterFailures: string[] = [];
  const urgentBlockers: string[] = [];

  if (!scholarship.degreeLevels.includes(profile.targetLevel)) {
    hardFilterFailures.push(
      `Eligible for ${scholarship.degreeLevels.join("/")} only (your target: ${profile.targetLevel}).`
    );
  }

  if (profile.academicPercentage < scholarship.minPercentage) {
    hardFilterFailures.push(
      `Minimum ${scholarship.minPercentage}% required (your score: ${profile.academicPercentage}%).`
    );
  }

  const sType = scholarship.scholarshipType;
  if (
    (sType === "NEED_BASED" || sType === "HYBRID") &&
    scholarship.maxFamilyIncomeINR !== null &&
    profile.annualFamilyIncomeINR > scholarship.maxFamilyIncomeINR
  ) {
    hardFilterFailures.push(
      `Annual family income exceeds ${
        sType === "HYBRID" ? "hybrid" : "need-based"
      } cap of ${formatINR(scholarship.maxFamilyIncomeINR)}.`
    );
  }

  if (!profile.hasPassport) {
    urgentBlockers.push(
      "Urgent Blocker: Missing Indian Passport — apply via Passport Seva (Tatkaal recommended) before portal & exam registration."
    );
  }

  const eligible = hardFilterFailures.length === 0;

  const scoreBreakdown: ScoreBreakdown = {
    incomeScore: computeIncomeScore(profile, scholarship),
    examScore: computeExamScore(profile, scholarship),
    academicsScore: computeAcademicsScore(profile, scholarship),
    profileScore: computeProfileScore(profile, scholarship),
  };

  let rawWeightedScore: number;
  if (sType === "NEED_BASED") {
    rawWeightedScore =
      0.4 * scoreBreakdown.incomeScore +
      0.3 * scoreBreakdown.examScore +
      0.2 * scoreBreakdown.academicsScore +
      0.1 * scoreBreakdown.profileScore;
  } else if (sType === "HYBRID") {
    rawWeightedScore =
      0.25 * scoreBreakdown.incomeScore +
      0.3 * scoreBreakdown.academicsScore +
      0.25 * scoreBreakdown.examScore +
      0.2 * scoreBreakdown.profileScore;
  } else {
    rawWeightedScore =
      0.4 * scoreBreakdown.academicsScore +
      0.25 * scoreBreakdown.examScore +
      0.3 * scoreBreakdown.profileScore +
      0.05 * scoreBreakdown.incomeScore;
  }

  const roundedRaw = clamp(Math.round(rawWeightedScore), 0, 100);
  const chancesScore = eligible ? roundedRaw : Math.min(roundedRaw, 34);
  const chancesTier = deriveChancesTier(chancesScore, eligible);

  const highlights: string[] = [];
  if (eligible) {
    highlights.push(
      sType === "NEED_BASED"
        ? "Meets need-based income ceiling"
        : sType === "HYBRID"
        ? "Meets merit & financial need criteria"
        : `Meets ${scholarship.minPercentage}%+ academic cutoff`
    );
  }
  if (scholarship.upfrontBufferINR <= 60000) {
    highlights.push("Low upfront buffer required");
  }
  if (profile.examReadiness === "Completed") {
    highlights.push("Exam readiness gives strong early advantage");
  } else if (
    profile.examReadiness === "Not Started" &&
    scholarship.requiresMandatoryExam
  ) {
    highlights.push(`Start ${scholarship.primaryExamLabel} prep soon`);
  }

  return {
    scholarship,
    eligible,
    hardFilterFailures,
    urgentBlockers,
    chancesScore,
    chancesTier,
    scoreBreakdown,
    highlights,
  };
}

export function matchScholarships(
  profile: StudentProfile,
  scholarships: Scholarship[] = SCHOLARSHIPS
): MatchResult[] {
  return scholarships
    .map((scholarship) => evaluateScholarship(profile, scholarship))
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      return b.chancesScore - a.chancesScore;
    });
}
