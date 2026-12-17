import { NextResponse } from "next/server";
import { extractJsonFromAi, generateWithGemini } from "@/lib/ai/gemini";
import { EXAM_DEFINITIONS } from "@/lib/exam-matcher";
import { formatINR } from "@/lib/format";
import { matchUniversities } from "@/lib/university-matcher";
import type { StudentProfile, University } from "@/lib/types";

export interface CollegePick {
  slug: string;
  name: string;
  country: string;
  qs_world_ranking: string;
  admissionChance: number;
  avg_starting_package: string;
  reason: string;
}

export interface CollegeAdvisorVerdict {
  roiSummary: string;
  safe: CollegePick[];
  target: CollegePick[];
  dream: CollegePick[];
  immediateAction: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      profile?: StudentProfile;
      universities?: University[];
    };

    const profile = body.profile;
    const universities = body.universities ?? [];

    if (!profile || universities.length === 0) {
      return NextResponse.json(
        { ok: false, error: "profile and universities are required." },
        { status: 400 }
      );
    }

    const evaluated = matchUniversities(profile, universities);
    const levelFiltered = evaluated.filter((e) =>
      e.university.degree_levels.includes(profile.targetLevel)
    );
    const pool = levelFiltered.length >= 8 ? levelFiltered : evaluated;

    const safePool = pool.filter((e) => e.category === "SAFE");
    const targetPool = pool.filter((e) => e.category === "TARGET");
    const dreamPool = pool.filter((e) => e.category === "DREAM");

    const toPick = (
      item: (typeof evaluated)[number],
      reason?: string
    ): CollegePick => ({
      slug: item.university.slug,
      name: item.university.name,
      country: item.university.country,
      qs_world_ranking: item.university.qs_world_ranking,
      admissionChance: item.admissionChance,
      avg_starting_package: item.university.avg_starting_package,
      reason:
        reason ??
        `${item.examStatusText} · ${item.university.placement_rate} · ${
          item.university.is_low_tuition
            ? "Low/free public tuition"
            : item.university.tuition_fee_range
        }`,
    });

    // Pick balanced 3 Safe, 3 Target, 2 Dream for fallback & prompt context
    const topSafe = (safePool.length >= 3 ? safePool : pool).slice(0, 3);
    const usedSlugs = new Set(topSafe.map((x) => x.university.slug));

    const topTarget = (
      targetPool.length >= 3
        ? targetPool
        : pool.filter((x) => !usedSlugs.has(x.university.slug))
    ).slice(0, 3);
    topTarget.forEach((x) => usedSlugs.add(x.university.slug));

    const topDream = (
      dreamPool.length >= 2
        ? dreamPool
        : [...pool]
            .reverse()
            .filter((x) => !usedSlugs.has(x.university.slug))
    ).slice(0, 2);

    const fallbackVerdict: CollegeAdvisorVerdict = {
      roiSummary: `Based on ${profile.academicPercentage}% academics, ${formatINR(
        profile.annualFamilyIncomeINR
      )}/yr family income, and ${profile.targetLevel} (${profile.targetField}) goals, prioritizing low-tuition European/Asian public hubs alongside 2 high-ceiling Dream picks maximizes post-grad ROI.`,
      safe: topSafe.map((item) => toPick(item)),
      target: topTarget.map((item) => toPick(item)),
      dream: topDream.map((item) => toPick(item)),
      immediateAction: !profile.hasPassport
        ? "Get your Indian passport issued via Tatkaal first, then lock English/entrance exam dates for your 3 Target universities."
        : `Apply to your 3 Target universities early alongside their linked scholarships (especially ${
            topTarget[0]?.university.linked_scholarships[0] ??
            "merit/need grants"
          }).`,
    };

    const takenExams = EXAM_DEFINITIONS.filter(
      (d) => profile.examScores?.[d.key]?.taken
    )
      .map(
        (d) =>
          `${d.shortLabel}: ${profile.examScores?.[d.key]?.score ?? "Taken"}`
      )
      .join(", ");

    const prompt = `
You are ScholarPath's AI College & ROI Advisor for Indian students.
Pick a realistic, high-ROI shortlist of EXACTLY 3 Safe, 3 Target, and 2 Dream universities from the candidate list below.

Student Profile:
- Target Level: ${profile.targetLevel}, Field: ${profile.targetField}, Intake: ${profile.targetIntake}
- Academics: ${profile.academicPercentage}%
- Annual Family Income: ${formatINR(profile.annualFamilyIncomeINR)}
- Exam Readiness: ${profile.examReadiness} (${takenExams || "No specific scores entered"})
- Passport: ${profile.hasPassport ? "Valid" : "Missing"}

Candidate Universities (use ONLY slugs from this list):
${pool
  .slice(0, 24)
  .map(
    (e) =>
      `- slug: ${e.university.slug} | ${e.university.name} (${e.university.country}) | ${e.university.qs_world_ranking} | Chance: ${e.admissionChance}% (${e.category}) | Tuition: ${e.university.tuition_fee_range} | Avg Package: ${e.university.avg_starting_package} | Placement: ${e.university.placement_rate}`
  )
  .join("\n")}

Return strict JSON matching this shape:
{
  "roiSummary": "2-sentence ROI & budget analysis for this student",
  "safe": [{ "slug": "", "name": "", "country": "", "qs_world_ranking": "", "admissionChance": 75, "avg_starting_package": "", "reason": "1 concise sentence" }],
  "target": [{ "slug": "", "name": "", "country": "", "qs_world_ranking": "", "admissionChance": 55, "avg_starting_package": "", "reason": "1 concise sentence" }],
  "dream": [{ "slug": "", "name": "", "country": "", "qs_world_ranking": "", "admissionChance": 22, "avg_starting_package": "", "reason": "1 concise sentence" }],
  "immediateAction": "1 concrete step this week"
}
`;

    const aiRaw = await generateWithGemini({
      systemInstruction:
        "Return valid JSON only. Only select universities from the provided candidate list and keep 3 safe, 3 target, and 2 dream items.",
      prompt,
      responseMimeType: "application/json",
      temperature: 0.35,
    });

    const parsed = extractJsonFromAi<CollegeAdvisorVerdict>(aiRaw);
    if (
      parsed &&
      Array.isArray(parsed.safe) &&
      Array.isArray(parsed.target) &&
      Array.isArray(parsed.dream)
    ) {
      return NextResponse.json({
        ok: true,
        source: "gemini-2.5-flash",
        verdict: parsed,
      });
    }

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
          err instanceof Error
            ? err.message
            : "Failed to generate AI college shortlist.",
      },
      { status: 500 }
    );
  }
}
