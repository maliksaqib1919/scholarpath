import { NextResponse } from "next/server";
import { generateWithGemini } from "@/lib/ai/gemini";
import { EXAM_DEFINITIONS } from "@/lib/exam-matcher";
import { formatINR } from "@/lib/format";
import { evaluateScholarship } from "@/lib/matching-engine";
import { computeAiPriority } from "@/lib/priority-engine";
import type { Scholarship, StudentProfile } from "@/lib/types";
import type { VoiceLanguageKey } from "@/lib/voice";

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

function formatTakenExams(profile: StudentProfile): string {
  const scores = profile.examScores ?? {};
  const list = EXAM_DEFINITIONS.filter((d) => scores[d.key]?.taken).map((d) => {
    const sc = scores[d.key]?.score;
    return sc !== undefined ? `${d.shortLabel}: ${sc}` : `${d.shortLabel}: Taken`;
  });
  return list.length > 0 ? list.join(", ") : "None entered yet";
}

function getLanguageInstruction(language: VoiceLanguageKey): string {
  switch (language) {
    case "hinglish":
      return "Reply strictly in warm, natural conversational Hinglish (everyday spoken Hindi-English mix in Latin script, e.g., 'Dekho, aapke 84 percent aur IELTS 7.0 ke saath kaafi solid chance hai...'). Avoid stiff translation.";
    case "hi-IN":
      return "Reply strictly in natural conversational Hindi using Devanagari script (हिन्दी). Speak warmly like a helpful senior Indian mentor.";
    case "pa-IN":
      return "Reply strictly in natural conversational Punjabi using Gurmukhi script (ਪੰਜਾਬੀ). Speak warmly like a helpful senior mentor.";
    case "bn-IN":
      return "Reply strictly in natural conversational Bengali using Bengali script (বাংলা). Speak warmly like a helpful senior mentor.";
    default:
      return "Reply strictly in natural, warm Indian English (en-IN) like a helpful senior mentor.";
  }
}

function buildFallbackReply(
  question: string,
  s: Scholarship,
  profile: StudentProfile,
  voiceMode: boolean,
  language: VoiceLanguageKey
): string {
  const match = evaluateScholarship(profile, s);
  const priority = computeAiPriority(match, profile);
  const q = question.toLowerCase();
  const examStatusLine =
    match.examMatch.microBadges
      .map((b) => b.text.replace(/[✅⚠️ℹ️]/g, "").trim())
      .join(", ") || `Exam readiness: ${profile.examReadiness}`;
  const bufferFormatted = formatINR(s.upfrontBufferINR);

  if (language === "hi-IN") {
    if (q.includes("cost") || q.includes("buffer") || q.includes("visa") || q.includes("खर्च")) {
      return `${s.shortName} के लिए लगभग ${bufferFormatted} का शुरुआती बजट तैयार रखें, जिसमें वीज़ा, दस्तावेज़ और पहले महीने का खर्च शामिल है। अच्छी बात यह है कि ट्यूशन फीस में ${s.tuitionWaiverPercent} प्रतिशत छूट मिलती है।`;
    }
    return `${s.shortName} में आपकी प्रोफ़ाइल के हिसाब से लगभग ${match.chancesScore} प्रतिशत तक अच्छा मौका है। अभी ${examStatusLine} दिख रहा है, और आपको लगभग ${bufferFormatted} का शुरुआती बफ़र लेकर ${s.deadlineLabel} से पहले आवेदन पूरा करना चाहिए।`;
  }

  if (language === "pa-IN") {
    if (q.includes("cost") || q.includes("buffer") || q.includes("visa")) {
      return `${s.shortName} ਲਈ ਲਗਭਗ ${bufferFormatted} ਦਾ ਸ਼ੁਰੂਆਤੀ ਬਫ਼ਰ ਤਿਆਰ ਰੱਖੋ, ਜਿਸ ਵਿੱਚ ਵੀਜ਼ਾ, ਦਸਤਾਵੇਜ਼ ਅਤੇ ਪਹਿਲੇ ਮਹੀਨੇ ਦਾ ਖਰਚਾ ਸ਼ਾਮਲ ਹੈ। ਇਸ ਵਿੱਚ ${s.tuitionWaiverPercent} ਫ਼ੀਸਦੀ ਟਿਊਸ਼ਨ ਫੀਸ ਮਾਫ਼ ਹੈ।`;
    }
    return `${s.shortName} ਵਿੱਚ ਤੁਹਾਡੇ ${profile.academicPercentage} ਫ਼ੀਸਦੀ ਅੰਕਾਂ ਨਾਲ ${match.chancesScore} ਵਿੱਚੋਂ ਵਧੀਆ ਸਕੋਰ ਬਣਦਾ ਹੈ। ਤੁਹਾਡੇ ਇਮਤਿਹਾਨਾਂ ਦੀ ਸਥਿਤੀ ${examStatusLine} ਹੈ, ਇਸ ਲਈ ${s.deadlineLabel} ਤੋਂ ਪਹਿਲਾਂ ਅਰਜ਼ੀ ਜ਼ਰੂਰ ਭਰੋ।`;
  }

  if (language === "bn-IN") {
    if (q.includes("cost") || q.includes("buffer") || q.includes("visa")) {
      return `${s.shortName} এর জন্য ভিসা, কাগজপত্র এবং প্রথম মাসের খরচ বাবদ প্রায় ${bufferFormatted} টাকা হাতে রাখা দরকার। তবে এখানে ${s.tuitionWaiverPercent} শতাংশ টিউশন ফি মওকুফ পাওয়া যায়।`;
    }
    return `${s.shortName} প্রোগ্রামে আপনার প্রোফাইল অনুযায়ী ম্যাচ স্কোর ১০০-এর মধ্যে ${match.chancesScore}। পরীক্ষার অবস্থা হলো ${examStatusLine}, আর ${s.deadlineLabel} তারিখের আগেই আবেদন জমা দেওয়া সবচেয়ে ভালো হবে।`;
  }

  if (language === "hinglish") {
    if (q.includes("sop") || q.includes("essay")) {
      return `Dekho, ${s.shortName} ke SOP mein seedha apne ${profile.targetField} ke real projects aur impact se shuru karo, apna ${profile.academicPercentage} percent record highlight karo, aur batao ki ${s.universityOrBody} ke kaunse modules tumhare career goal se match karte hain.`;
    }
    if (q.includes("cost") || q.includes("buffer") || q.includes("visa") || q.includes("hidden")) {
      return `${s.shortName} ke liye lagbhag ${bufferFormatted} ka upfront buffer ready rakhna chahiye, kyunki visa, apostille aur pehle mahine ke rehne ka kharcha pehle aata hai. Baaki ${s.tuitionWaiverPercent} percent tuition waiver aur ${s.annualStipendSummary} kaafi strong support deta hai.`;
    }
    return `Sach kahoon toh ${s.shortName} mein aapka chances score ${match.chancesScore} out of 100 hai. Abhi aapka exam status ${examStatusLine} dikha raha hai, toh ${s.deadlineLabel} se pehle documents ready karke apply zaroor kar dena.`;
  }

  // English (en-IN)
  if (q.includes("chance") || q.includes("realistic") || q.includes("score")) {
    const base = `Honestly, your profile looks quite solid for ${s.shortName} with a ${match.chancesScore} out of 100 match score and ${s.acceptanceRate} estimated acceptance. ${
      match.eligible
        ? `You clear the ${s.minPercentage} percent academic cutoff, and on exams: ${examStatusLine}.`
        : `Right now there is an eligibility gap: ${match.hardFilterFailures.join(" ")}`
    }`;
    return voiceMode
      ? base
      : `${base}\n\nPriority: ${priority.priorityLabel} — ${priority.aiReason}`;
  }

  if (q.includes("sop") || q.includes("essay") || q.includes("letter")) {
    return voiceMode
      ? `For ${s.shortName}, skip generic intros and open your SOP with a real ${profile.targetField} project you built. Quantify two or three results alongside your ${profile.academicPercentage} percent score, then connect directly to specific labs or modules at ${s.universityOrBody}.`
      : `SOP Structure Tips for ${s.name} (${s.country}):\n1. Hook (15%): Open with a concrete ${profile.targetField} problem you worked on.\n2. Proof (45%): Quantify 2–3 projects or internships alongside your ${profile.academicPercentage}% score.\n3. Fit (25%): Name labs or modules at ${s.universityOrBody}.\n4. Impact (15%): Clear 3–5 year India-to-${s.country} goal.`;
  }

  if (
    q.includes("hidden") ||
    q.includes("cost") ||
    q.includes("visa") ||
    q.includes("buffer") ||
    q.includes("money")
  ) {
    return voiceMode
      ? `Plan for about ${bufferFormatted} in liquid upfront funds for ${s.shortName}. Even with ${s.tuitionWaiverPercent} percent tuition coverage, you will pay upfront for MEA apostille, visa fees, flights, and your first month of stay before the stipend arrives.`
      : `Hidden Costs & Visa Buffer for ${s.name}:\n• Estimated Upfront Buffer: ${bufferFormatted} — ${s.upfrontBufferBreakdown}\n• Living Coverage: ${s.livingCostCoverage}`;
  }

  if (q.includes("4-week") || q.includes("action plan") || q.includes("plan")) {
    return voiceMode
      ? `Here is a simple 4-week plan before ${s.deadlineLabel}. Week 1, ${
          profile.hasPassport
            ? "confirm your passport validity"
            : "apply via Tatkaal Passport Seva right away"
        } and lock your course choices. Week 2, wrap up ${s.primaryExamLabel} and transcripts. Week 3, draft your SOP, build your CV, and brief two recommenders. Week 4, review everything and submit early.`
      : `4-Week Action Plan for ${s.name} (Deadline: ${s.deadlineLabel}):\n• Week 1: ${
          profile.hasPassport
            ? "Confirm passport validity (18+ months)"
            : "Apply via Passport Seva (Tatkaal) immediately"
        } & shortlist courses.\n• Week 2: Complete ${s.primaryExamLabel} & request official transcripts.\n• Week 3: Draft SOP, generate CV (/cv-builder), and brief 2 recommenders.\n• Week 4: Upload all documents and submit early on ${s.officialUrl}.`;
  }

  if (q.includes("passport") || q.includes("blocker")) {
    return profile.hasPassport
      ? `Your passport is ready—just make sure it stays valid at least 18 months past ${profile.targetIntake}.`
      : `Missing your passport is an urgent blocker for ${s.shortName}. Apply via Tatkaal on Passport Seva right away so you can register for ${s.primaryExamLabel} and portal forms smoothly.`;
  }

  return voiceMode
    ? `${s.shortName} in ${s.country} gives you a ${match.chancesScore} out of 100 match right now. ${examStatusLine}. Keep about ${bufferFormatted} ready upfront and aim to submit ahead of ${s.deadlineLabel}.`
    : `${s.name} (${s.country}): ${s.detailedOverview} Current match: ${match.chancesScore}/100 (${match.chancesTier}). Exam status: ${examStatusLine}.`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      scholarship?: Scholarship;
      profile?: StudentProfile;
      question?: string;
      messages?: ChatTurn[];
      voiceMode?: boolean;
      language?: VoiceLanguageKey;
    };

    const {
      scholarship,
      profile,
      question,
      messages = [],
      voiceMode = false,
      language = "en-IN",
    } = body;

    if (!scholarship || !profile || !question?.trim()) {
      return NextResponse.json(
        { ok: false, error: "scholarship, profile, and question are required." },
        { status: 400 }
      );
    }

    const match = evaluateScholarship(profile, scholarship);
    const priority = computeAiPriority(match, profile);
    const takenExamsSummary = formatTakenExams(profile);
    const examBadgesSummary =
      match.examMatch.microBadges.map((b) => b.text).join(" | ") ||
      "No specific exam scores entered yet";

    const languageRule = getLanguageInstruction(language);

    const prompt = `
Scholarship Context:
- Name: ${scholarship.name} (${scholarship.country}, ${scholarship.universityOrBody})
- Level: ${scholarship.degreeLevels.join("/")}, Type: ${scholarship.scholarshipType}
- Overview: ${scholarship.detailedOverview}
- Acceptance Rate: ${scholarship.acceptanceRate}, Competition: ${scholarship.competitionLevel}
- Tuition Waiver: ${scholarship.tuitionWaiverPercent}%, Stipend: ${scholarship.annualStipendSummary}
- Living Coverage: ${scholarship.livingCostCoverage}
- Upfront Buffer (INR): ${formatINR(scholarship.upfrontBufferINR)} (${scholarship.upfrontBufferBreakdown})
- Exam Requirements: ${JSON.stringify(scholarship.examRequirements)}
- Key Dates: ${scholarship.importantDates.map((d) => `${d.label}: ${d.date}`).join("; ")}
- Selection Tips: ${scholarship.selectionTips.join(" | ")}

Student Profile & Exact Exam Scores:
- Education: ${profile.currentEducation}
- Target: ${profile.targetLevel} in ${profile.targetField} (${profile.targetIntake})
- Academics: ${profile.academicPercentage}%, Family Income: ${formatINR(profile.annualFamilyIncomeINR)}
- Passport: ${profile.hasPassport ? "Ready" : "Missing (Urgent Blocker)"}
- Exam Readiness: ${profile.examReadiness}
- Taken Exam Scores: ${takenExamsSummary}
- Automated Exam Evaluation: ${examBadgesSummary} (Meets all: ${match.examMatch.meetsAllExamRequirements})
- Engine Score: ${match.chancesScore}/100 (${match.chancesTier}), Priority: ${priority.priorityLabel}, Eligible: ${match.eligible}

Recent conversation:
${messages
  .slice(-6)
  .map((m) => `${m.role === "user" ? "Student" : "Advisor"}: ${m.text}`)
  .join("\n")}

Student Question: ${question.trim()}

Language Instruction: ${languageRule}

${
  voiceMode
    ? "VOICE MODE ACTIVE: Sound like a warm, friendly senior mentor on a real phone call. Keep your answer crisp (2 to 4 natural spoken sentences, under 85 words). Strictly NO markdown symbols (**, *, #, bullet points), NO emojis, NO robotic intros like 'Based on the data provided', and NO raw URLs."
    : "Reply concisely (under 180 words), warmly, and specifically for an Indian applicant."
}
`;

    const aiReply = await generateWithGemini({
      systemInstruction:
        "You are a warm, knowledgeable senior Indian student mentor helping with overseas scholarships. Ground every figure, deadline, and exam requirement strictly in the provided data. Never invent phone numbers.",
      prompt,
      temperature: 0.5,
    });

    if (aiReply) {
      return NextResponse.json({
        ok: true,
        source: "gemini-2.5-flash",
        reply: aiReply,
      });
    }

    return NextResponse.json({
      ok: true,
      source: "smart-fallback",
      reply: buildFallbackReply(
        question,
        scholarship,
        profile,
        voiceMode,
        language
      ),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to answer question.",
      },
      { status: 500 }
    );
  }
}
