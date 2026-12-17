import { formatINRCompact } from "./format";
import { AiPriorityInfo, MatchResult, PriorityTier, StudentProfile } from "./types";

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function parseDateFromText(text: string): Date | null {
  const lower = text.toLowerCase();
  if (lower.includes("rolling")) return null;

  // Match patterns like "15 Jan 2027" or "Jan 2027" or "Mid Jul 2027"
  const fullMatch = text.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (fullMatch) {
    const day = Number(fullMatch[1]);
    const month = MONTHS[fullMatch[2].toLowerCase()];
    const year = Number(fullMatch[3]);
    if (month !== undefined) {
      return new Date(year, month, day);
    }
  }

  const monthYearMatch = text.match(/([A-Za-z]+)\s+(\d{4})/);
  if (monthYearMatch) {
    const month = MONTHS[monthYearMatch[1].toLowerCase()];
    const year = Number(monthYearMatch[2]);
    if (month !== undefined) {
      // Assume 15th of the month for month-level windows
      return new Date(year, month, 15);
    }
  }

  return null;
}

export function getDeadlineCountdown(
  deadlineLabel: string,
  importantDates: { label: string; date: string }[],
  now: Date = new Date()
): { daysLeft: number | null; deadlineBadgeText: string } {
  if (deadlineLabel.toLowerCase().includes("rolling")) {
    return { daysLeft: null, deadlineBadgeText: "Rolling Admissions" };
  }

  const candidates: Date[] = [];
  const deadlineEntry = importantDates.find((d) =>
    d.label.toLowerCase().includes("deadline")
  );
  if (deadlineEntry) {
    const parsed = parseDateFromText(deadlineEntry.date);
    if (parsed) candidates.push(parsed);
  }
  const parsedLabel = parseDateFromText(deadlineLabel);
  if (parsedLabel) candidates.push(parsedLabel);

  for (const d of importantDates) {
    const parsed = parseDateFromText(d.date);
    if (parsed) candidates.push(parsed);
  }

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const upcoming = candidates
    .map((dt) => Math.ceil((dt.getTime() - todayStart.getTime()) / 86400000))
    .filter((diff) => diff >= 0)
    .sort((a, b) => a - b);

  if (upcoming.length > 0) {
    const days = upcoming[0];
    if (days === 0) return { daysLeft: 0, deadlineBadgeText: "Due today" };
    if (days === 1) return { daysLeft: 1, deadlineBadgeText: "1 day left" };
    return { daysLeft: days, deadlineBadgeText: `${days} days left` };
  }

  if (candidates.length > 0) {
    return { daysLeft: null, deadlineBadgeText: "Next 2027/28 cycle" };
  }

  return { daysLeft: null, deadlineBadgeText: deadlineLabel || "Check portal" };
}

const PRIORITY_LABELS: Record<PriorityTier, string> = {
  MUST_APPLY: "🔥 Must Apply",
  STRONG_MATCH: "✅ Strong Match",
  DREAM_REACH: "🎯 Dream / Reach",
  SAFE_BACKUP: "🛡️ Safe Backup",
};

export function computeAiPriority(
  result: MatchResult,
  profile: StudentProfile,
  now: Date = new Date()
): AiPriorityInfo {
  const { scholarship, eligible, chancesScore } = result;
  const { daysLeft, deadlineBadgeText } = getDeadlineCountdown(
    scholarship.deadlineLabel,
    scholarship.importantDates,
    now
  );

  // Base score starts from chancesScore
  let score = chancesScore;

  // Competition modifier
  if (scholarship.competitionLevel === "Accessible") score += 8;
  else if (scholarship.competitionLevel === "Moderate") score += 6;
  else if (scholarship.competitionLevel === "High") score += 2;
  else score -= 5; // Very High

  // Funding & buffer fit
  if (scholarship.tuitionWaiverPercent === 100) score += 5;
  if (scholarship.upfrontBufferINR <= 150000) score += 6;
  else if (scholarship.upfrontBufferINR > 800000) score -= 8;

  // Deadline urgency bonus (sweet spot: 10-75 days left)
  if (daysLeft !== null && daysLeft >= 7 && daysLeft <= 75) {
    score += 6;
  }

  if (!eligible) {
    score = Math.min(score, 32);
  }

  const priorityScore = Math.max(0, Math.min(100, Math.round(score)));

  let priorityTier: PriorityTier;
  let aiReason: string;

  if (!eligible) {
    priorityTier = "DREAM_REACH";
    aiReason =
      result.hardFilterFailures[0] ??
      "Does not meet current hard eligibility filter.";
  } else if (
    priorityScore >= 76 &&
    scholarship.competitionLevel !== "Very High" &&
    scholarship.upfrontBufferINR <= 350000
  ) {
    priorityTier = "MUST_APPLY";
    aiReason = `High ${chancesScore}/100 match with ${scholarship.tuitionWaiverPercent}% waiver & manageable ${formatINRCompact(
      scholarship.upfrontBufferINR
    )} buffer.`;
  } else if (
    scholarship.competitionLevel === "Very High" ||
    (profile.academicPercentage < (scholarship.avgSelectedPercentage ?? 85) &&
      chancesScore < 72)
  ) {
    priorityTier = "DREAM_REACH";
    aiReason = `Highly selective (${scholarship.acceptanceRate}); strong upside if SOP/research stands out.`;
  } else if (
    priorityScore >= 64 ||
    (chancesScore >= 68 && scholarship.tuitionWaiverPercent >= 75)
  ) {
    priorityTier = "STRONG_MATCH";
    aiReason = `Solid ${profile.academicPercentage}% profile alignment for ${scholarship.country} (${scholarship.competitionLevel.toLowerCase()} competition).`;
  } else {
    priorityTier = "SAFE_BACKUP";
    aiReason = `Accessible backup (${scholarship.acceptanceRate}); keep as a safety option alongside full-rides.`;
  }

  return {
    priorityTier,
    priorityLabel: PRIORITY_LABELS[priorityTier],
    priorityScore,
    aiReason,
    daysLeft,
    deadlineBadgeText,
  };
}
