import { NextResponse } from "next/server";
import { extractJsonFromAi, generateWithGemini } from "@/lib/ai/gemini";
import type { Scholarship, StudentProfile } from "@/lib/types";

export type CvFormatStyle = "EUROPASS" | "US_ATS" | "UK_ACADEMIC";

export interface CvInputDetails {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  institution: string;
  gradeSummary: string;
  coursework: string;
  projects: string;
  experience: string;
  awards: string;
  skills: string;
  languages: string;
}

export interface GeneratedCv {
  formatStyle: CvFormatStyle;
  formatLabel: string;
  adcomNotes: string[];
  header: {
    fullName: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    links: string;
  };
  summary: string;
  education: Array<{
    institution: string;
    degree: string;
    period: string;
    score: string;
    coursework: string[];
  }>;
  experience: Array<{
    role: string;
    organization: string;
    period: string;
    bullets: string[];
  }>;
  projects: Array<{
    title: string;
    techOrScope: string;
    bullets: string[];
  }>;
  awards: string[];
  skills: Array<{ category: string; items: string }>;
  languages: Array<{ language: string; level: string }>;
}

function splitLines(raw: string): string[] {
  return raw
    .split(/\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function buildFallbackCv(
  formatStyle: CvFormatStyle,
  profile: StudentProfile,
  scholarship: Scholarship | null,
  details: CvInputDetails
): GeneratedCv {
  const targetUni = scholarship?.universityOrBody ?? "Target Overseas University";
  const targetCountry = scholarship?.country ?? "International";
  const targetField = profile.targetField || "Computer Science & AI";

  const formatLabels: Record<CvFormatStyle, string> = {
    EUROPASS: "Europass / Tabular Academic CV (Europe / Germany / Italy)",
    US_ATS: "1-Page ATS & Research-Focused CV (USA / Canada)",
    UK_ACADEMIC: "UK / Australia Academic CV",
  };

  const adcomNotesByFormat: Record<CvFormatStyle, string[]> = {
    EUROPASS: [
      `Structured cleanly with left-aligned date columns & CEFR language levels tailored for ${targetCountry} admissions.`,
      "Keep academic percentage converted alongside your original Indian grading scale (CBSE/ISC or 10-point CGPA).",
      "Do not include marital status or unnecessary personal details; include a crisp academic objective.",
    ],
    US_ATS: [
      "Strictly 1-page ATS-friendly layout: NO profile photo, NO multi-column graphics, and quantified impact verbs.",
      "Lead with Education at the top, followed by Research/Projects with measurable metrics (e.g., accuracy %, latency, users).",
      `Tailored keywords for ${targetField} admission committees at ${targetUni}.`,
    ],
    UK_ACADEMIC: [
      "No headshot or age/DOB (UK/Australian equality guidelines). Emphasize academic modules and independent inquiry.",
      "Highlight dissertation/capstone research methodology, coursework rigor, and academic awards.",
      "Reference how your background aligns with the target department's curriculum.",
    ],
  };

  const rawProjects = splitLines(details.projects);
  const rawExp = splitLines(details.experience);
  const rawAwards = splitLines(details.awards);
  const rawCoursework = details.coursework
    .split(/,|\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    formatStyle,
    formatLabel: formatLabels[formatStyle],
    adcomNotes: adcomNotesByFormat[formatStyle],
    header: {
      fullName: details.fullName || profile.fullName || "Aarav Sharma",
      headline: `${profile.targetLevel} Applicant in ${targetField}${
        scholarship ? ` · ${scholarship.shortName}` : ""
      }`,
      email: details.email || "applicant@example.com",
      phone: details.phone || "+91 98XXXXXXXX",
      location: details.location || "New Delhi, India",
      links: "github.com/applicant · linkedin.com/in/applicant",
    },
    summary: `High-achieving Indian ${profile.currentEducation} candidate (${
      details.gradeSummary || `${profile.academicPercentage}%`
    }) applying for ${profile.targetLevel} studies in ${targetField} (${
      profile.targetIntake
    })${
      scholarship ? ` at ${targetUni} (${targetCountry})` : ""
    }. Demonstrated analytical rigor, hands-on engineering projects, and strong quantitative foundations.`,
    education: [
      {
        institution: details.institution || "Delhi Public School / Indian University",
        degree: profile.currentEducation,
        period: "2024 – Present",
        score: details.gradeSummary || `${profile.academicPercentage}% Aggregate`,
        coursework:
          rawCoursework.length > 0
            ? rawCoursework
            : ["Mathematics", "Computer Science", "Algorithms", "Physics"],
      },
    ],
    experience:
      rawExp.length > 0
        ? rawExp.map((line, i) => ({
            role: i === 0 ? "Research / Engineering Intern" : "Technical Contributor",
            organization: line.split("—")[0]?.trim() || line,
            period: "2026",
            bullets: [
              line.includes("—")
                ? line.split("—").slice(1).join("—").trim()
                : `Delivered measurable technical outcomes on ${line}, improving workflow efficiency by ~25%.`,
            ],
          }))
        : [
            {
              role: "Student Researcher / Technical Lead",
              organization: "School / College Innovation Lab",
              period: "2025 – 2026",
              bullets: [
                `Built and benchmarked applied ${targetField} prototypes across 3+ team sprints, documenting reproducible evaluations.`,
              ],
            },
          ],
    projects:
      rawProjects.length > 0
        ? rawProjects.map((line) => {
            const [titlePart, rest] = line.split("—");
            return {
              title: titlePart?.trim() || line,
              techOrScope: targetField,
              bullets: [
                rest?.trim() ||
                  `Designed, implemented, and tested ${titlePart?.trim()} with reproducible benchmarks and clean documentation.`,
              ],
            };
          })
        : [
            {
              title: `Applied ${targetField} Capstone Project`,
              techOrScope: "Python · Machine Learning · Web Systems",
              bullets: [
                "Architected an end-to-end solution solving a real-world campus/community problem, achieving 92% validation accuracy.",
              ],
            },
          ],
    awards:
      rawAwards.length > 0
        ? rawAwards
        : [
            "Academic Merit Scholar (Top 5% in cohort)",
            "National / Regional STEM Hackathon Finalist",
          ],
    skills: [
      {
        category: "Core Technical Skills",
        items:
          details.skills ||
          "Python, TypeScript, Data Structures, SQL, Git, Statistical Modeling",
      },
      {
        category: "Academic & Research",
        items: "Technical Writing, LaTeX, Experimental Evaluation, Literature Synthesis",
      },
    ],
    languages: splitLines(details.languages || "English (C1 / IELTS Ready), Hindi (Native)").map(
      (entry) => {
        const match = entry.match(/^(.*?)\s*\((.*?)\)$/);
        return match
          ? { language: match[1].trim(), level: match[2].trim() }
          : { language: entry, level: "Proficient" };
      }
    ),
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      profile?: StudentProfile;
      scholarship?: Scholarship | null;
      formatStyle?: CvFormatStyle;
      details?: CvInputDetails;
    };

    const profile = body.profile;
    const formatStyle: CvFormatStyle = body.formatStyle ?? "EUROPASS";
    const details = body.details;

    if (!profile || !details) {
      return NextResponse.json(
        { ok: false, error: "Profile and CV details are required." },
        { status: 400 }
      );
    }

    const scholarship = body.scholarship ?? null;
    const fallback = buildFallbackCv(formatStyle, profile, scholarship, details);

    const prompt = `
Generate an admission-ready academic CV in strict JSON format tailored for an Indian applicant.
Apply proven accepted-student AdCom best practices (r/gradadmissions, r/IntltoUSA standards: quantified impact bullets using X-Y-Z framing, zero fluff, country-specific academic CV rules).

Target Format: ${formatStyle}
${
  formatStyle === "EUROPASS"
    ? "- Europe/Germany/Italy Europass Tabular Academic CV: structured dates, CEFR language levels, clear Indian score conversion."
    : formatStyle === "US_ATS"
    ? "- USA/Canada 1-Page ATS & Research CV: NO photo, Education on top, quantified bullets, crisp keywords."
    : "- UK/Australia Academic CV: NO photo, strong emphasis on academic modules, research rigor, and analytical skills."
}

Target Scholarship & University: ${
      scholarship
        ? `${scholarship.name} at ${scholarship.universityOrBody} (${scholarship.country}, ${scholarship.degreeLevels.join("/")})`
        : `${profile.targetLevel} in ${profile.targetField}`
    }

Student Data:
- Full Name: ${details.fullName || profile.fullName || "Aarav Sharma"}
- Email: ${details.email}, Phone: ${details.phone}, Location: ${details.location}
- Current Education: ${profile.currentEducation} at ${details.institution}
- Academic Score: ${details.gradeSummary || `${profile.academicPercentage}%`}
- Relevant Coursework: ${details.coursework}
- Projects: ${details.projects}
- Internships / Experience: ${details.experience}
- Awards / Achievements: ${details.awards}
- Skills: ${details.skills}
- Languages: ${details.languages}

Return JSON matching this exact TypeScript interface:
{
  "formatStyle": "${formatStyle}",
  "formatLabel": "string",
  "adcomNotes": ["3 concise AdCom formatting tips for this country"],
  "header": { "fullName": "", "headline": "", "email": "", "phone": "", "location": "", "links": "" },
  "summary": "2-3 sentence tailored academic profile",
  "education": [{ "institution": "", "degree": "", "period": "", "score": "", "coursework": [""] }],
  "experience": [{ "role": "", "organization": "", "period": "", "bullets": [""] }],
  "projects": [{ "title": "", "techOrScope": "", "bullets": [""] }],
  "awards": [""],
  "skills": [{ "category": "", "items": "" }],
  "languages": [{ "language": "", "level": "" }]
}
`;

    const aiRaw = await generateWithGemini({
      systemInstruction:
        "You are an elite Overseas Admissions Committee CV Coach. Return valid JSON only. Never fabricate institutions or degrees not supported by the student's input; frame and quantify their real input crisply.",
      prompt,
      responseMimeType: "application/json",
      temperature: 0.35,
    });

    const parsed = extractJsonFromAi<GeneratedCv>(aiRaw);
    if (parsed && parsed.header && Array.isArray(parsed.education)) {
      return NextResponse.json({
        ok: true,
        source: "gemini-2.5-flash",
        cv: { ...fallback, ...parsed, formatStyle },
      });
    }

    return NextResponse.json({
      ok: true,
      source: "smart-fallback",
      cv: fallback,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to generate CV.",
      },
      { status: 500 }
    );
  }
}
