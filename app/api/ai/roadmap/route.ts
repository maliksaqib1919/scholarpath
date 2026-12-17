import { NextResponse } from "next/server";
import { extractJsonFromAi, generateWithGemini } from "@/lib/ai/gemini";
import { formatINR } from "@/lib/format";
import type { AiRoadmapMilestone, Scholarship, StudentProfile } from "@/lib/types";

interface RoadmapResponsePayload {
  summary: string;
  milestones: AiRoadmapMilestone[];
}

function buildFallbackRoadmap(
  scholarship: Scholarship,
  profile: StudentProfile,
  currentStage: string,
  currentDate: string
): RoadmapResponsePayload {
  const level = scholarship.degreeLevels[0] ?? profile.targetLevel;
  const needProfEmail = level === "PhD" || level === "PG";

  return {
    summary: `Personalized ${currentStage} roadmap generated on ${currentDate} targeting ${scholarship.name} (${scholarship.deadlineLabel}) for ${profile.targetIntake} intake.`,
    milestones: [
      {
        id: "ai-step-1",
        timeframe: "Weeks 1–2 (Immediate)",
        phase: "Identity & Eligibility",
        title: profile.hasPassport
          ? "Audit Passport, Transcripts & Course Shortlist"
          : "Urgent: Passport Seva (Tatkaal) & Course Shortlist",
        actionItems: [
          profile.hasPassport
            ? "Verify Indian passport has 18+ months validity past September 2027."
            : "Submit Tatkaal Passport Seva application immediately—required before portal/exam signup.",
          `Shortlist 2–3 specific ${level} programs under ${scholarship.universityOrBody}.`,
        ],
      },
      {
        id: "ai-step-2",
        timeframe: "Weeks 3–6",
        phase: "Standardized Tests",
        title: `Lock ${scholarship.primaryExamLabel} Score`,
        actionItems: [
          profile.examReadiness === "Completed"
            ? "Verify test score validity and download official PDF scorecards."
            : `Book ${scholarship.primaryExamLabel} test date and complete 4 timed mock tests.`,
          "Request an official Medium of Instruction (MOI) certificate from your Indian institution as backup.",
        ],
      },
      {
        id: "ai-step-3",
        timeframe: "Weeks 7–9",
        phase: needProfEmail ? "Outreach & LORs" : "LORs & Activities",
        title: needProfEmail
          ? "Professor Cold-Emails & Recommender Briefing"
          : "School Recommender Briefing & Portfolio Proof",
        actionItems: [
          needProfEmail
            ? `Email 3–5 faculty members at ${scholarship.universityOrBody} with a concise 150-word research pitch + tailored CV.`
            : "Compile verified Olympiad, hackathon, and leadership certificates.",
          "Share your CV & bullet summary with 2–3 recommenders at least 4 weeks before deadline.",
        ],
      },
      {
        id: "ai-step-4",
        timeframe: `Before ${scholarship.deadlineLabel}`,
        phase: "SOP, CV & Portal Submission",
        title: "Tailored CV, SOP Drafts & Final Portal Upload",
        actionItems: [
          `Generate a ${scholarship.country}-format CV via ScholarPath CV Builder and run 2 SOP review cycles.`,
          scholarship.scholarshipType !== "MERIT_BASED"
            ? "Finalize apostilled/translated Family Income Certificate & parents' ITR."
            : "Complete apostille/attestation on academic transcripts.",
          `Submit complete application on ${scholarship.officialUrl} at least 7 days early.`,
        ],
      },
      {
        id: "ai-step-5",
        timeframe: "Post-Submission to Arrival",
        phase: "Interviews & Visa Filing",
        title: `Interview Prep & ${scholarship.country} Student Visa`,
        actionItems: [
          "Run mock interview covering academic motivation, technical basics, and post-study goals.",
          `Assemble ${formatINR(
            scholarship.upfrontBufferINR
          )} liquid INR buffer for visa appointment, health cover, and arrival settlement.`,
        ],
      },
    ],
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      scholarship?: Scholarship;
      profile?: StudentProfile;
      currentStage?: string;
      currentDate?: string;
    };

    const { scholarship, profile } = body;
    const currentStage =
      body.currentStage?.trim() || profile?.currentEducation || "Final Year / Class 12";
    const currentDate =
      body.currentDate?.trim() || new Date().toISOString().slice(0, 10);

    if (!scholarship || !profile) {
      return NextResponse.json(
        { ok: false, error: "scholarship and profile are required." },
        { status: 400 }
      );
    }

    const prompt = `
Create a personalized month-by-month / week-by-week scholarship application roadmap for an Indian student.

Today's Date: ${currentDate}
Student's Current Semester/Year: ${currentStage}
Student Profile:
- Target Level: ${profile.targetLevel}, Field: ${profile.targetField}, Intake: ${profile.targetIntake}
- Academics: ${profile.academicPercentage}%, Income: ${formatINR(profile.annualFamilyIncomeINR)}
- Passport Ready: ${profile.hasPassport ? "Yes" : "No (flag Urgent Blocker in Step 1)"}
- Exam Readiness: ${profile.examReadiness}

Target Scholarship:
- Name: ${scholarship.name} (${scholarship.country}, ${scholarship.universityOrBody})
- Type: ${scholarship.scholarshipType}, Deadline: ${scholarship.deadlineLabel}
- Required Exams: ${scholarship.requiredExams.map((e) => `${e.name} (${e.requirement})`).join("; ")}
- Required Documents: ${scholarship.requiredDocuments.map((d) => d.title).join("; ")}
- Important Dates: ${scholarship.importantDates.map((d) => `${d.label}: ${d.date}`).join("; ")}
- Upfront Buffer: ${formatINR(scholarship.upfrontBufferINR)}

Return strict JSON matching this exact shape (5 to 6 milestones covering tests, professor outreach if PG/PhD, LORs, SOP drafts, portal submission, and visa filing):
{
  "summary": "1-2 sentence personalized timeline overview",
  "milestones": [
    {
      "id": "ai-step-1",
      "timeframe": "e.g., Dec 2026 – Jan 2027 (Weeks 1–3)",
      "phase": "e.g., Preparation",
      "title": "concise milestone title",
      "actionItems": ["2-3 concrete bullet tasks"]
    }
  ]
}
`;

    const aiRaw = await generateWithGemini({
      systemInstruction:
        "You are an expert overseas admissions planner for Indian students. Return valid JSON only with unique milestone ids starting with 'ai-step-'.",
      prompt,
      responseMimeType: "application/json",
      temperature: 0.35,
    });

    const parsed = extractJsonFromAi<RoadmapResponsePayload>(aiRaw);
    if (
      parsed &&
      Array.isArray(parsed.milestones) &&
      parsed.milestones.length > 0
    ) {
      const normalized: RoadmapResponsePayload = {
        summary: parsed.summary || `Custom AI roadmap for ${scholarship.name}`,
        milestones: parsed.milestones.map((m, idx) => ({
          id: m.id?.startsWith("ai-step-") ? m.id : `ai-step-${idx + 1}`,
          timeframe: m.timeframe || `Phase ${idx + 1}`,
          phase: m.phase || "Action",
          title: m.title || "Milestone",
          actionItems: Array.isArray(m.actionItems) ? m.actionItems : [],
        })),
      };
      return NextResponse.json({
        ok: true,
        source: "gemini-2.5-flash",
        roadmap: normalized,
      });
    }

    return NextResponse.json({
      ok: true,
      source: "smart-fallback",
      roadmap: buildFallbackRoadmap(
        scholarship,
        profile,
        currentStage,
        currentDate
      ),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to generate AI roadmap.",
      },
      { status: 500 }
    );
  }
}
