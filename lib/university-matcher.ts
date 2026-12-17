import universitiesSeed from "@/data/universities.json";
import type {
  StudentProfile,
  University,
  UniversityChanceCategory,
  UniversityMatchResult,
} from "./types";

const UNIVERSITIES = universitiesSeed as University[];

function parseAcceptanceMidpoint(acceptanceRate: string): number {
  const nums = acceptanceRate.match(/\d+/g)?.map(Number) ?? [20];
  if (nums.length >= 2) return (nums[0] + nums[1]) / 2;
  return nums[0];
}

export function getAllUniversitiesLocal(): University[] {
  return UNIVERSITIES;
}

export function evaluateUniversityMatch(
  profile: StudentProfile,
  university: University
): UniversityMatchResult {
  const highlights: string[] = [];
  const pct = Math.max(0, Math.min(100, profile.academicPercentage));
  const minGpa = university.min_gpa_percent;
  const acceptanceMid = parseAcceptanceMidpoint(university.acceptance_rate);

  // 1. Academic baseline (0-55 pts)
  let score = 45;
  const gpaDiff = pct - minGpa;
  if (gpaDiff >= 10) {
    score += 24;
    highlights.push(`Academic score (${pct}%) well above ${minGpa}% min`);
  } else if (gpaDiff >= 4) {
    score += 15;
    highlights.push(`Meets ${minGpa}% academic threshold (+${gpaDiff.toFixed(0)}%)`);
  } else if (gpaDiff >= 0) {
    score += 6;
    highlights.push(`Meets minimum ${minGpa}% threshold`);
  } else {
    score -= Math.min(35, Math.round(Math.abs(gpaDiff) * 2.8));
    highlights.push(`${Math.abs(gpaDiff).toFixed(0)}% below ${minGpa}% typical cutoff`);
  }

  // 2. Selectivity adjustment based on acceptance rate
  if (acceptanceMid <= 7) {
    score -= 22; // Hyper-selective (MIT, Harvard, Stanford, Oxford, Cambridge)
  } else if (acceptanceMid <= 15) {
    score -= 10;
  } else if (acceptanceMid >= 30) {
    score += 8;
  }

  // 3. Degree level fit
  if (!university.degree_levels.includes(profile.targetLevel)) {
    score -= 20;
  }

  // 4. Exam score match (-18 to +16 pts)
  const scores = profile.examScores ?? {};
  const req = university.exam_requirements;
  let examStatusText = `Readiness: ${profile.examReadiness}`;

  if (scores.ielts?.taken && typeof scores.ielts.score === "number" && req.ielts_min) {
    if (scores.ielts.score >= req.ielts_min) {
      score += 10;
      examStatusText = `✅ IELTS ${scores.ielts.score} Meets ${req.ielts_min}`;
    } else {
      score -= 14;
      examStatusText = `⚠️ IELTS ${scores.ielts.score} Below ${req.ielts_min}`;
    }
  } else if (
    scores.toefl?.taken &&
    typeof scores.toefl.score === "number" &&
    req.toefl_min
  ) {
    if (scores.toefl.score >= req.toefl_min) {
      score += 10;
      examStatusText = `✅ TOEFL ${scores.toefl.score} Meets ${req.toefl_min}`;
    } else {
      score -= 14;
      examStatusText = `⚠️ TOEFL ${scores.toefl.score} Below ${req.toefl_min}`;
    }
  } else if (profile.examReadiness === "Completed") {
    score += 6;
  } else if (profile.examReadiness === "Not Started") {
    score -= 8;
  }

  if (req.sat_min && profile.targetLevel === "UG") {
    if (scores.sat?.taken && typeof scores.sat.score === "number") {
      if (scores.sat.score >= req.sat_min) {
        score += 8;
        examStatusText = `✅ SAT ${scores.sat.score} Meets ${req.sat_min}`;
      } else {
        score -= 14;
        examStatusText = `⚠️ SAT ${scores.sat.score} Below ${req.sat_min}`;
      }
    } else {
      score -= 6;
      if (!examStatusText.startsWith("⚠️")) {
        examStatusText = `⚠️ Needs SAT ${req.sat_min}+`;
      }
    }
  }

  if (req.gre_min && profile.targetLevel !== "UG") {
    if (scores.gre?.taken && typeof scores.gre.score === "number") {
      if (scores.gre.score >= req.gre_min) {
        score += 8;
        examStatusText = `✅ GRE ${scores.gre.score} Meets ${req.gre_min}`;
      } else {
        score -= 12;
        examStatusText = `⚠️ GRE ${scores.gre.score} Below ${req.gre_min}`;
      }
    } else if (scores.gate?.taken) {
      score += 4;
    } else {
      score -= 5;
    }
  }

  if (req.cents_min && profile.targetLevel === "UG") {
    if (scores.cents_jee?.taken && typeof scores.cents_jee.score === "number") {
      if (scores.cents_jee.score >= req.cents_min) {
        score += 8;
        examStatusText = `✅ CEnT-S ${scores.cents_jee.score} Meets ${req.cents_min}`;
      } else {
        score -= 10;
        examStatusText = `⚠️ CEnT-S ${scores.cents_jee.score} Below ${req.cents_min}`;
      }
    } else {
      examStatusText = `⚠️ Needs CEnT-S (${req.cents_min}+)`;
    }
  }

  const admissionChance = Math.max(4, Math.min(96, Math.round(score)));

  let category: UniversityChanceCategory;
  let categoryLabel: string;
  if (admissionChance >= 70) {
    category = "SAFE";
    categoryLabel = "🟢 Safe (70%+)";
  } else if (admissionChance >= 40) {
    category = "TARGET";
    categoryLabel = "🟡 Target (40–69%)";
  } else {
    category = "DREAM";
    categoryLabel = "🔴 Dream / Reach (<40%)";
  }

  return {
    university,
    admissionChance,
    category,
    categoryLabel,
    matchHighlights: highlights,
    examStatusText,
  };
}

export function matchUniversities(
  profile: StudentProfile,
  universities: University[] = UNIVERSITIES
): UniversityMatchResult[] {
  return universities
    .map((u) => evaluateUniversityMatch(profile, u))
    .sort((a, b) => b.admissionChance - a.admissionChance);
}
