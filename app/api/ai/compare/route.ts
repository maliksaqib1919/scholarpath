import { NextResponse } from "next/server";
import { extractJsonFromAi, generateWithGemini } from "@/lib/ai/gemini";
import { formatINR } from "@/lib/format";
import { evaluateScholarship } from "@/lib/matching-engine";
import { computeAiPriority } from "@/lib/priority-engine";
import type { Scholarship, StudentProfile } from "@/lib/types";

interface CompareVerdict {
  winnerSlug: string;
  winnerName: string;
  headline: string;
  rationale: string;
  ranking: Array<{
    slug: string;
    name: string;
    rank: number;
    reason: string;
  }>;
  immediateNextStep: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      profile?: StudentProfile;
      scholarships?: Scholarship[];
    };

    const profile = body.profile;
    const scholarships = body.scholarships ?? [];

    if (!profile || scholarships.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Provide a student profile and at least 2 scholarships." },
        { status: 400 }
      );
    }

    const evaluated = scholarships.map((s) => {
      const match = evaluateScholarship(profile, s);
      const priority = computeAiPriority(match, profile);
      return { scholarship: s, match, priority };
    });

    const sortedFallback = [...evaluated].sort((a, b) => {
      if (a.match.eligible !== b.match.eligible) {
        return a.match.eligible ? -1 : 1;
      }
      return b.priority.priorityScore - a.priority.priorityScore;
    });

    const prompt = `
You are an expert overseas scholarship advisor for Indian students.
Compare these ${evaluated.length} scholarships for this student and recommend which one to prioritize FIRST.

Student Profile:
- Level: ${profile.targetLevel}, Field: ${profile.targetField}, Intake: ${profile.targetIntake}
- Academics: ${profile.academicPercentage}%
- Annual Family Income: ${formatINR(profile.annualFamilyIncomeINR)}
- Passport Ready: ${profile.hasPassport ? "Yes" : "No"}
- Exam Readiness: ${profile.examReadiness}

Scholarships:
${evaluated
  .map(
    ({ scholarship: s, match, priority }) => `
- Slug: ${s.slug}
  Name: ${s.name} (${s.country})
  Level: ${s.degreeLevels.join("/")}, Type: ${s.scholarshipType}
  Tuition Waiver: ${s.tuitionWaiverPercent}%, Stipend: ${s.annualStipendSummary}
  Upfront Buffer: ${formatINR(s.upfrontBufferINR)}, Living Coverage: ${s.livingCostCoverage}
  Acceptance Rate: ${s.acceptanceRate}, Competition: ${s.competitionLevel}
  Deadline: ${s.deadlineLabel} (${priority.deadlineBadgeText})
  Eligible: ${match.eligible ? "Yes" : `No (${match.hardFilterFailures.join("; ")})`}
  Chances Score: ${match.chancesScore}/100, AI Priority Score: ${priority.priorityScore}/100 (${priority.priorityLabel})
`
  )
  .join("\n")}

Return strict JSON matching this exact shape:
{
  "winnerSlug": "string",
  "winnerName": "string",
  "headline": "short crisp verdict headline (max 14 words)",
  "rationale": "2-3 sentences comparing ROI, upfront INR buffer, competition, and deadlines for this student",
  "ranking": [
    { "slug": "string", "name": "string", "rank": 1, "reason": "1 concise sentence" }
  ],
  "immediateNextStep": "1 concrete action the student should do this week"
}
`;

    const aiRaw = await generateWithGemini({
      systemInstruction:
        "Return valid JSON only. Ground all numbers, buffers, and deadlines strictly in the provided data.",
      prompt,
      responseMimeType: "application/json",
      temperature: 0.3,
    });

    const parsed = extractJsonFromAi<CompareVerdict>(aiRaw);
    if (parsed && parsed.winnerSlug && Array.isArray(parsed.ranking)) {
      return NextResponse.json({
        ok: true,
        source: "gemini-2.5-flash",
        verdict: parsed,
      });
    }

    // Graceful deterministic fallback
    const winner = sortedFallback[0];
    const runnerUp = sortedFallback[1];

    const fallbackVerdict: CompareVerdict = {
      winnerSlug: winner.scholarship.slug,
      winnerName: winner.scholarship.name,
      headline: `Prioritize ${winner.scholarship.shortName} first (${winner.priority.priorityLabel})`,
      rationale: `${winner.scholarship.name} leads with a ${winner.priority.priorityScore}/100 AI Priority score (${winner.match.chancesScore}/100 chances) and ${winner.scholarship.tuitionWaiverPercent}% tuition coverage in ${winner.scholarship.country}. Compared to ${runnerUp.scholarship.shortName} (${formatINR(
        runnerUp.scholarship.upfrontBufferINR
      )} upfront), it offers ${
        winner.scholarship.upfrontBufferINR <= runnerUp.scholarship.upfrontBufferINR
          ? "equal or lower upfront INR friction"
          : "strong overall funding ROI"
      } with ${winner.scholarship.acceptanceRate} acceptance.`,
      ranking: sortedFallback.map((item, idx) => ({
        slug: item.scholarship.slug,
        name: item.scholarship.name,
        rank: idx + 1,
        reason: `${item.priority.priorityLabel} · ${item.match.chancesScore}/100 chances · ${formatINR(
          item.scholarship.upfrontBufferINR
        )} buffer (${item.scholarship.competitionLevel} competition).`,
      })),
      immediateNextStep: !profile.hasPassport
        ? "Apply via Passport Seva (Tatkaal) immediately, then lock required exam dates."
        : `Start your ${winner.scholarship.shortName} checklist and prepare ${winner.scholarship.primaryExamLabel} ahead of ${winner.scholarship.deadlineLabel}.`,
    };

    return NextResponse.json({
      ok: true,
      source: "smart-fallback",
      verdict: fallbackVerdict,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to generate comparison verdict.",
      },
      { status: 500 }
    );
  }
}
