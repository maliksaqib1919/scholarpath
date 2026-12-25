"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Lightbulb,
  Loader2,
  Printer,
  Save,
  Sparkles,
} from "lucide-react";
import type {
  CvFormatStyle,
  CvInputDetails,
  GeneratedCv,
} from "@/app/api/ai/generate-cv/route";
import { DEFAULT_SAMPLE_PROFILE } from "@/lib/storage";
import { saveAccountCvData } from "@/lib/supabase/accounts";
import { createClient } from "@/lib/supabase/client";
import type {
  AccountCvSnapshot,
  Scholarship,
  StudentProfile,
} from "@/lib/types";

interface CvBuilderClientProps {
  scholarships: Scholarship[];
  initialProfile: StudentProfile | null;
  accountId: string | null;
  userEmail: string | null;
  username?: string | null;
  initialScholarshipSlug: string | null;
  initialSavedCv?: AccountCvSnapshot | null;
}

const EUROPASS_COUNTRIES = new Set([
  "Italy",
  "Germany",
  "France",
  "Hungary",
  "Netherlands",
  "Sweden",
  "Switzerland",
  "Ireland",
  "Poland",
  "Austria",
]);

const US_ATS_COUNTRIES = new Set(["USA", "Canada"]);

function detectFormatForCountry(country?: string): CvFormatStyle {
  if (!country) return "EUROPASS";
  if (EUROPASS_COUNTRIES.has(country)) return "EUROPASS";
  if (US_ATS_COUNTRIES.has(country)) return "US_ATS";
  return "UK_ACADEMIC";
}

export function CvBuilderClient({
  scholarships,
  initialProfile,
  accountId,
  userEmail,
  username,
  initialScholarshipSlug,
  initialSavedCv,
}: CvBuilderClientProps) {
  const profile = initialProfile ?? DEFAULT_SAMPLE_PROFILE;

  const initialScholarship = useMemo(() => {
    const preferredSlug = initialScholarshipSlug || initialSavedCv?.selectedSlug;
    if (!preferredSlug) return scholarships[0] ?? null;
    return (
      scholarships.find(
        (s) => s.slug === preferredSlug || s.id === preferredSlug
      ) ??
      scholarships[0] ??
      null
    );
  }, [scholarships, initialScholarshipSlug, initialSavedCv]);

  const [selectedSlug, setSelectedSlug] = useState<string>(
    initialScholarship?.slug ?? ""
  );
  const selectedScholarship = useMemo(
    () =>
      scholarships.find(
        (s) => s.slug === selectedSlug || s.id === selectedSlug
      ) ?? null,
    [scholarships, selectedSlug]
  );

  const [formatStyle, setFormatStyle] = useState<CvFormatStyle>(() => {
    const saved = initialSavedCv?.formatStyle;
    if (saved === "EUROPASS" || saved === "US_ATS" || saved === "UK_ACADEMIC") {
      return saved;
    }
    return detectFormatForCountry(initialScholarship?.country);
  });

  const savedDetails = initialSavedCv?.details as Partial<CvInputDetails> | undefined;
  const [details, setDetails] = useState<CvInputDetails>({
    fullName:
      savedDetails?.fullName ||
      profile.fullName ||
      (userEmail ? userEmail.split("@")[0] : "Aarav Sharma"),
    email:
      savedDetails?.email ||
      userEmail ||
      (username ? `${username}@scholarpath.student` : "aarav.sharma@example.com"),
    phone: savedDetails?.phone || "+91 98100 XXXXX",
    location: savedDetails?.location || "New Delhi, India",
    institution: savedDetails?.institution || profile.currentEducation,
    gradeSummary:
      savedDetails?.gradeSummary || `${profile.academicPercentage}% Aggregate`,
    coursework:
      savedDetails?.coursework ||
      "Linear Algebra, Data Structures, Machine Learning, Calculus",
    projects:
      savedDetails?.projects ||
      "ScholarPath AI Matcher — Built a 2-layer scholarship scoring engine using TypeScript and Postgres, processing 70+ global programs.\nSmart Bus Telemetry — Designed IoT route ETA predictor reducing wait uncertainty by 22% across 15 campus routes.",
    experience:
      savedDetails?.experience ||
      "Summer Research Intern, IIIT Lab — Evaluated LLM retrieval accuracy across 1,200 queries, cutting latency by 30%.",
    awards:
      savedDetails?.awards ||
      "CBSE Academic Merit Certificate (Top 2%)\nRegional Smart India Hackathon Finalist (2026)",
    skills:
      savedDetails?.skills ||
      "Python, TypeScript, React, Next.js, SQL, PyTorch, Git, LaTeX",
    languages:
      savedDetails?.languages || "English (C1 / IELTS Ready), Hindi (Native)",
  });

  const [cv, setCv] = useState<GeneratedCv | null>(
    (initialSavedCv?.generatedCv as GeneratedCv | undefined) ?? null
  );
  const [cvSource, setCvSource] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [savingCv, setSavingCv] = useState(false);
  const [cvSavedText, setCvSavedText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");

  const persistCvSnapshot = async (
    nextDetails: CvInputDetails,
    nextCv: GeneratedCv | null,
    nextFormat: CvFormatStyle,
    nextSlug: string
  ) => {
    const snapshot: AccountCvSnapshot = {
      details: nextDetails as unknown as Record<string, string>,
      generatedCv: nextCv ?? undefined,
      formatStyle: nextFormat,
      selectedSlug: nextSlug,
    };

    if (typeof window !== "undefined" && accountId) {
      try {
        window.localStorage.setItem(
          `scholarpath_cv_v1_${accountId}`,
          JSON.stringify(snapshot)
        );
      } catch {
        // Ignore storage errors
      }
    }

    if (accountId) {
      setSavingCv(true);
      const supabase = createClient();
      const { error: saveErr } = await saveAccountCvData(
        supabase,
        accountId,
        snapshot
      );
      setSavingCv(false);
      if (!saveErr) {
        setCvSavedText(username ? `Saved to @${username}` : "CV saved");
        setTimeout(() => setCvSavedText(null), 2500);
      }
    }
  };

  useEffect(() => {
    if (initialSavedCv || !accountId || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(`scholarpath_cv_v1_${accountId}`);
      if (!raw) return;
      const parsed = JSON.parse(raw) as AccountCvSnapshot;
      if (parsed.details) {
        setDetails((prev) => ({
          ...prev,
          ...(parsed.details as Partial<CvInputDetails>),
        }));
      }
      if (parsed.generatedCv) {
        setCv(parsed.generatedCv as GeneratedCv);
      }
    } catch {
      // Ignore parse errors
    }
  }, [accountId, initialSavedCv]);

  const handleScholarshipChange = (nextSlug: string) => {
    setSelectedSlug(nextSlug);
    const found = scholarships.find((s) => s.slug === nextSlug);
    if (found) {
      setFormatStyle(detectFormatForCountry(found.country));
    }
  };

  const handleGenerateCv = async () => {
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch("/api/ai/generate-cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          scholarship: selectedScholarship,
          formatStyle,
          details,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        source?: string;
        cv?: GeneratedCv;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.cv) {
        setError(data.error ?? "Could not generate CV.");
        return;
      }
      setCv(data.cv);
      setCvSource(data.source ?? null);
      setMobileView("preview");
      await persistCvSnapshot(details, data.cv, formatStyle, selectedSlug);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error generating CV."
      );
    } finally {
      setGenerating(false);
    }
  };

  const activeCv: GeneratedCv = cv ?? {
    formatStyle,
    formatLabel:
      formatStyle === "EUROPASS"
        ? "Europass / Tabular Academic CV"
        : formatStyle === "US_ATS"
        ? "1-Page ATS & Research CV"
        : "UK / Australia Academic CV",
    adcomNotes: [
      "Click 'Generate Tailored CV' to run AdCom bullet quantification & country-specific framing.",
      "You can edit any field directly on this A4 sheet before clicking Download as PDF.",
    ],
    header: {
      fullName: details.fullName,
      headline: `${profile.targetLevel} Applicant in ${profile.targetField}${
        selectedScholarship ? ` · ${selectedScholarship.shortName}` : ""
      }`,
      email: details.email,
      phone: details.phone,
      location: details.location,
      links: "github.com/applicant · linkedin.com/in/applicant",
    },
    summary: `Indian ${profile.currentEducation} candidate (${details.gradeSummary}) targeting ${profile.targetLevel} in ${profile.targetField} (${profile.targetIntake}).`,
    education: [
      {
        institution: details.institution,
        degree: profile.currentEducation,
        period: "2024 – Present",
        score: details.gradeSummary,
        coursework: details.coursework
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      },
    ],
    experience: details.experience
      .split("\n")
      .filter(Boolean)
      .map((line) => ({
        role: line.split("—")[0]?.trim() || "Intern",
        organization: selectedScholarship?.universityOrBody || "Research Lab",
        period: "2026",
        bullets: [line.split("—")[1]?.trim() || line],
      })),
    projects: details.projects
      .split("\n")
      .filter(Boolean)
      .map((line) => ({
        title: line.split("—")[0]?.trim() || line,
        techOrScope: profile.targetField,
        bullets: [line.split("—")[1]?.trim() || line],
      })),
    awards: details.awards.split("\n").filter(Boolean),
    skills: [{ category: "Technical Skills", items: details.skills }],
    languages: details.languages
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((entry) => ({ language: entry, level: "" })),
  };

  return (
    <div className="cv-print-container space-y-6">
      {/* Header (hidden on print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href={
              selectedScholarship
                ? `/scholarships/${selectedScholarship.slug}`
                : "/dashboard"
            }
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            {selectedScholarship
              ? `Back to ${selectedScholarship.shortName}`
              : "Back to Dashboard"}
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            <FileText className="h-6 w-6 text-indigo-600" />
            University-Specific Academic CV Builder
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Tailored to country Admission Committee standards (Europass, US
            1-Page ATS, UK Academic) with inline editing &amp; clean A4 PDF
            export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerateCv}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-60 sm:text-sm"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Tailoring CV...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate Tailored CV
              </>
            )}
          </button>

          <button
            type="button"
            disabled={savingCv}
            onClick={() =>
              persistCvSnapshot(details, cv, formatStyle, selectedSlug)
            }
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/40 disabled:opacity-60 sm:text-sm"
          >
            {savingCv ? (
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            ) : (
              <Save className="h-4 w-4 text-indigo-600" />
            )}
            {cvSavedText ? cvSavedText : "Save CV"}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/40 sm:text-sm"
          >
            <Printer className="h-4 w-4 text-indigo-600" />
            Download as PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="no-print flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Mobile Edit / Preview Toggle Tab (< xl) */}
      <div className="no-print grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm xl:hidden">
        <button
          type="button"
          onClick={() => setMobileView("edit")}
          className={`min-h-[44px] rounded-xl text-xs font-semibold transition ${
            mobileView === "edit"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          1. Edit Details
        </button>
        <button
          type="button"
          onClick={() => setMobileView("preview")}
          className={`min-h-[44px] rounded-xl text-xs font-semibold transition ${
            mobileView === "preview"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          2. Live A4 Preview
        </button>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="cv-print-container grid grid-cols-1 gap-6 xl:grid-cols-[420px_1fr]">
        {/* Left Controls Panel (Hidden on Print) */}
        <aside
          className={`no-print space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${
            mobileView === "edit" ? "block" : "hidden xl:block"
          }`}
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Target Scholarship / University
            </label>
            <select
              value={selectedSlug}
              onChange={(e) => handleScholarshipChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-indigo-500 focus:bg-white sm:text-sm"
            >
              <option value="">General Overseas Application</option>
              {scholarships.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.flagEmoji} {s.name} ({s.country} · {s.degreeLevels.join("/")})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Country / AdCom CV Format
            </span>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  {
                    key: "EUROPASS",
                    title: "Europe / Germany / Italy",
                    desc: "Europass / Tabular Academic CV",
                  },
                  {
                    key: "US_ATS",
                    title: "USA / Canada",
                    desc: "1-Page ATS & Research-focused CV",
                  },
                  {
                    key: "UK_ACADEMIC",
                    title: "UK / Australia / Asia",
                    desc: "Academic Module & Research CV",
                  },
                ] as { key: CvFormatStyle; title: string; desc: string }[]
              ).map((fmt) => (
                <button
                  key={fmt.key}
                  type="button"
                  onClick={() => setFormatStyle(fmt.key)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    formatStyle === fmt.key
                      ? "border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">
                    {fmt.title}
                  </div>
                  <div className="text-[11px] text-slate-500">{fmt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Student Inputs */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Full Name
                </label>
                <input
                  type="text"
                  value={details.fullName}
                  onChange={(e) =>
                    setDetails({ ...details, fullName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Location
                </label>
                <input
                  type="text"
                  value={details.location}
                  onChange={(e) =>
                    setDetails({ ...details, location: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Email
                </label>
                <input
                  type="email"
                  value={details.email}
                  onChange={(e) =>
                    setDetails({ ...details, email: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Phone
                </label>
                <input
                  type="text"
                  value={details.phone}
                  onChange={(e) =>
                    setDetails({ ...details, phone: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  School / University
                </label>
                <input
                  type="text"
                  value={details.institution}
                  onChange={(e) =>
                    setDetails({ ...details, institution: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Score / GPA
                </label>
                <input
                  type="text"
                  value={details.gradeSummary}
                  onChange={(e) =>
                    setDetails({ ...details, gradeSummary: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Relevant Coursework
              </label>
              <input
                type="text"
                value={details.coursework}
                onChange={(e) =>
                  setDetails({ ...details, coursework: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Research / Projects (one per line)
              </label>
              <textarea
                rows={3}
                value={details.projects}
                onChange={(e) =>
                  setDetails({ ...details, projects: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Internships / Experience (one per line)
              </label>
              <textarea
                rows={2}
                value={details.experience}
                onChange={(e) =>
                  setDetails({ ...details, experience: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Awards &amp; Honors
              </label>
              <textarea
                rows={2}
                value={details.awards}
                onChange={(e) =>
                  setDetails({ ...details, awards: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Skills &amp; Languages
              </label>
              <input
                type="text"
                value={details.skills}
                onChange={(e) =>
                  setDetails({ ...details, skills: e.target.value })
                }
                className="mb-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
              <input
                type="text"
                value={details.languages}
                onChange={(e) =>
                  setDetails({ ...details, languages: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>
          </div>
        </aside>

        {/* Right: AdCom Notes + Live Editable A4 Print Preview */}
        <div
          className={`cv-print-container space-y-4 ${
            mobileView === "preview" ? "block" : "hidden xl:block"
          }`}
        >
          {/* AdCom Guidance Banner (hidden on print) */}
          <div className="no-print rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                <Lightbulb className="h-4 w-4 text-indigo-600" />
                <span>{activeCv.formatLabel} · AdCom Standards</span>
              </div>
              {cvSource && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200">
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  Generated via {cvSource}
                </span>
              )}
            </div>
            <ul className="mt-2 space-y-1 text-xs text-indigo-950">
              {activeCv.adcomNotes.map((note) => (
                <li key={note}>• {note}</li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] font-medium text-indigo-700">
              Tip: Click directly on any text in the A4 sheet below to edit
              inline before exporting to PDF.
            </p>
          </div>

          {/* A4 Paper Preview */}
          <div className="cv-print-sheet mx-auto w-full max-w-[794px] break-words rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-8 lg:p-11">
            {/* Header */}
            <header
              className={`border-b pb-4 ${
                formatStyle === "EUROPASS"
                  ? "border-indigo-700"
                  : "border-slate-900"
              }`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2
                  contentEditable
                  suppressContentEditableWarning
                  className="text-2xl font-bold tracking-tight text-slate-900 outline-none focus:bg-indigo-50/40"
                >
                  {activeCv.header.fullName}
                </h2>
                {formatStyle === "EUROPASS" && (
                  <span className="text-[11px] font-bold uppercase tracking-widest text-indigo-700">
                    Curriculum Vitae · Europass Academic
                  </span>
                )}
              </div>
              <div
                contentEditable
                suppressContentEditableWarning
                className="mt-0.5 text-sm font-medium text-slate-700 outline-none focus:bg-indigo-50/40"
              >
                {activeCv.header.headline}
              </div>
              <div
                contentEditable
                suppressContentEditableWarning
                className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 outline-none focus:bg-indigo-50/40"
              >
                <span>{activeCv.header.email}</span>
                <span>·</span>
                <span>{activeCv.header.phone}</span>
                <span>·</span>
                <span>{activeCv.header.location}</span>
                <span>·</span>
                <span>{activeCv.header.links}</span>
              </div>
            </header>

            {/* Summary */}
            <section className="mt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                {formatStyle === "UK_ACADEMIC"
                  ? "Personal Statement & Research Focus"
                  : "Academic Profile"}
              </h3>
              <p
                contentEditable
                suppressContentEditableWarning
                className="mt-1.5 text-xs leading-relaxed text-slate-700 outline-none focus:bg-indigo-50/40"
              >
                {activeCv.summary}
              </p>
            </section>

            {/* Education */}
            <section className="mt-5">
              <h3 className="border-b border-slate-200 pb-1 text-xs font-bold uppercase tracking-wider text-indigo-800">
                Education
              </h3>
              <div className="mt-2.5 space-y-2.5">
                {activeCv.education.map((edu, idx) => (
                  <div
                    key={idx}
                    className={
                      formatStyle === "EUROPASS"
                        ? "grid grid-cols-1 gap-1 sm:grid-cols-[125px_1fr] sm:gap-4 print:grid-cols-[125px_1fr] print:gap-4"
                        : ""
                    }
                  >
                    {formatStyle === "EUROPASS" && (
                      <div
                        contentEditable
                        suppressContentEditableWarning
                        className="text-xs font-semibold text-slate-500 outline-none"
                      >
                        {edu.period}
                      </div>
                    )}
                    <div>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span
                          contentEditable
                          suppressContentEditableWarning
                          className="text-sm font-bold text-slate-900 outline-none"
                        >
                          {edu.institution}
                        </span>
                        {formatStyle !== "EUROPASS" && (
                          <span
                            contentEditable
                            suppressContentEditableWarning
                            className="text-xs font-medium text-slate-500 outline-none"
                          >
                            {edu.period}
                          </span>
                        )}
                      </div>
                      <div
                        contentEditable
                        suppressContentEditableWarning
                        className="text-xs text-slate-700 outline-none"
                      >
                        {edu.degree} — <strong>{edu.score}</strong>
                      </div>
                      {edu.coursework.length > 0 && (
                        <div
                          contentEditable
                          suppressContentEditableWarning
                          className="mt-1 text-[11px] text-slate-600 outline-none"
                        >
                          <strong>Relevant Coursework: </strong>
                          {edu.coursework.join(", ")}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Research & Experience */}
            {activeCv.experience.length > 0 && (
              <section className="mt-5">
                <h3 className="border-b border-slate-200 pb-1 text-xs font-bold uppercase tracking-wider text-indigo-800">
                  Research &amp; Work Experience
                </h3>
                <div className="mt-2.5 space-y-3">
                  {activeCv.experience.map((exp, idx) => (
                    <div
                      key={idx}
                      className={
                        formatStyle === "EUROPASS"
                          ? "grid grid-cols-[125px_1fr] gap-4"
                          : ""
                      }
                    >
                      {formatStyle === "EUROPASS" && (
                        <div
                          contentEditable
                          suppressContentEditableWarning
                          className="text-xs font-semibold text-slate-500 outline-none"
                        >
                          {exp.period}
                        </div>
                      )}
                      <div>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span
                            contentEditable
                            suppressContentEditableWarning
                            className="text-xs font-bold text-slate-900 outline-none sm:text-sm"
                          >
                            {exp.role} · {exp.organization}
                          </span>
                          {formatStyle !== "EUROPASS" && (
                            <span
                              contentEditable
                              suppressContentEditableWarning
                              className="text-xs text-slate-500 outline-none"
                            >
                              {exp.period}
                            </span>
                          )}
                        </div>
                        <ul className="mt-1 space-y-1 text-xs leading-relaxed text-slate-700">
                          {exp.bullets.map((b, bi) => (
                            <li
                              key={bi}
                              contentEditable
                              suppressContentEditableWarning
                              className="outline-none focus:bg-indigo-50/40"
                            >
                              • {b}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Projects */}
            {activeCv.projects.length > 0 && (
              <section className="mt-5">
                <h3 className="border-b border-slate-200 pb-1 text-xs font-bold uppercase tracking-wider text-indigo-800">
                  Selected Academic Projects
                </h3>
                <div className="mt-2.5 space-y-3">
                  {activeCv.projects.map((proj, idx) => (
                    <div key={idx}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span
                          contentEditable
                          suppressContentEditableWarning
                          className="text-xs font-bold text-slate-900 outline-none sm:text-sm"
                        >
                          {proj.title}
                        </span>
                        <span
                          contentEditable
                          suppressContentEditableWarning
                          className="text-[11px] font-medium text-slate-500 outline-none"
                        >
                          {proj.techOrScope}
                        </span>
                      </div>
                      <ul className="mt-1 space-y-1 text-xs leading-relaxed text-slate-700">
                        {proj.bullets.map((b, bi) => (
                          <li
                            key={bi}
                            contentEditable
                            suppressContentEditableWarning
                            className="outline-none focus:bg-indigo-50/40"
                          >
                            • {b}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Awards, Skills, Languages */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <section>
                <h3 className="border-b border-slate-200 pb-1 text-xs font-bold uppercase tracking-wider text-indigo-800">
                  Honors &amp; Awards
                </h3>
                <ul className="mt-2 space-y-1 text-xs text-slate-700">
                  {activeCv.awards.map((award, idx) => (
                    <li
                      key={idx}
                      contentEditable
                      suppressContentEditableWarning
                      className="outline-none focus:bg-indigo-50/40"
                    >
                      • {award}
                    </li>
                  ))}
                </ul>
              </section>

              <section>
                <h3 className="border-b border-slate-200 pb-1 text-xs font-bold uppercase tracking-wider text-indigo-800">
                  Skills &amp; Languages
                </h3>
                <div className="mt-2 space-y-1.5 text-xs text-slate-700">
                  {activeCv.skills.map((sk, idx) => (
                    <div
                      key={idx}
                      contentEditable
                      suppressContentEditableWarning
                      className="outline-none focus:bg-indigo-50/40"
                    >
                      <strong>{sk.category}: </strong>
                      {sk.items}
                    </div>
                  ))}
                  {activeCv.languages.length > 0 && (
                    <div
                      contentEditable
                      suppressContentEditableWarning
                      className="outline-none focus:bg-indigo-50/40"
                    >
                      <strong>Languages: </strong>
                      {activeCv.languages
                        .map((l) =>
                          l.level ? `${l.language} (${l.level})` : l.language
                        )
                        .join(", ")}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
