"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  Building2,
  Calendar,
  Check,
  CheckSquare,
  Clock,
  Copy,
  ExternalLink,
  FileCheck2,
  FileText,
  GraduationCap,
  Lightbulb,
  ListChecks,
  Loader2,
  Mail,
  Milestone,
  Sparkles,
  Square,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { hasAnyExamTaken } from "@/lib/exam-matcher";
import { formatINR } from "@/lib/format";
import { evaluateScholarship } from "@/lib/matching-engine";
import { computeAiPriority } from "@/lib/priority-engine";
import { DEFAULT_SAMPLE_PROFILE, loadLocalExamScores } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import { saveShortlist } from "@/lib/supabase/db";
import type {
  AiRoadmapMilestone,
  ApplicationStatus,
  Scholarship,
  StudentProfile,
} from "@/lib/types";
import { AiAdvisorDrawer } from "./AiAdvisorDrawer";
import { ChancesBadge } from "./ChancesBadge";

type DetailTab = "overview" | "guidance" | "documents" | "contacts";

interface RoadmapDetailClientProps {
  userId: string;
  scholarship: Scholarship;
  initialProfile: StudentProfile | null;
  initialStatus: ApplicationStatus;
  initialCheckedDocs: Record<string, boolean>;
  initialAiRoadmap: AiRoadmapMilestone[] | null;
}

const PHASE_STYLES: Record<string, string> = {
  Preparation: "bg-sky-50 text-sky-700 ring-sky-200",
  Application: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  Assessment: "bg-amber-50 text-amber-700 ring-amber-200",
  "Visa & Travel": "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

const CATEGORY_STYLES: Record<string, string> = {
  Identity: "bg-amber-50 text-amber-700",
  Academic: "bg-indigo-50 text-indigo-700",
  Financial: "bg-emerald-50 text-emerald-700",
  Application: "bg-slate-100 text-slate-700",
};

const STATUS_OPTIONS: ApplicationStatus[] = [
  "Not Started",
  "Shortlisted",
  "In Progress",
  "Submitted",
];

export function RoadmapDetailClient({
  userId,
  scholarship,
  initialProfile,
  initialStatus,
  initialCheckedDocs,
  initialAiRoadmap,
}: RoadmapDetailClientProps) {
  const [profile, setProfile] = useState<StudentProfile>(
    initialProfile ?? DEFAULT_SAMPLE_PROFILE
  );
  const usingFallbackProfile = !initialProfile;

  useEffect(() => {
    if (!hasAnyExamTaken(profile.examScores)) {
      const localScores = loadLocalExamScores(userId);
      if (hasAnyExamTaken(localScores)) {
        setProfile((prev) => ({ ...prev, examScores: localScores }));
      }
    }
  }, [profile.examScores, userId]);

  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [status, setStatus] = useState<ApplicationStatus>(initialStatus);
  const [checkedSteps, setCheckedSteps] =
    useState<Record<string, boolean>>(initialCheckedDocs);
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingSteps, setSavingSteps] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Module 6: Personalized AI Roadmap
  const [currentStage, setCurrentStage] = useState(profile.currentEducation);
  const [aiRoadmap, setAiRoadmap] = useState<AiRoadmapMilestone[] | null>(
    initialAiRoadmap
  );
  const [aiRoadmapSummary, setAiRoadmapSummary] = useState<string | null>(null);
  const [aiRoadmapSource, setAiRoadmapSource] = useState<string | null>(null);
  const [generatingRoadmap, setGeneratingRoadmap] = useState(false);

  const matchResult = useMemo(
    () => evaluateScholarship(profile, scholarship),
    [profile, scholarship]
  );

  const priority = useMemo(
    () => computeAiPriority(matchResult, profile),
    [matchResult, profile]
  );

  const persistShortlistState = async (
    nextSteps: Record<string, boolean>,
    nextStatus: ApplicationStatus,
    nextRoadmap?: AiRoadmapMilestone[] | null
  ) => {
    setSyncError(null);
    const supabase = createClient();
    const { error } = await saveShortlist(
      supabase,
      userId,
      scholarship.id,
      nextSteps,
      {
        calculatedScore: matchResult.chancesScore,
        chancesLabel: matchResult.chancesTier,
        status: nextStatus,
        aiRoadmap: nextRoadmap,
      }
    );
    if (error) {
      setSyncError(`Could not sync to Supabase: ${error}`);
      return false;
    }
    return true;
  };

  const handleStatusChange = async (nextStatus: ApplicationStatus) => {
    const prev = status;
    setStatus(nextStatus);
    setSavingStatus(true);
    const ok = await persistShortlistState(checkedSteps, nextStatus, aiRoadmap);
    if (!ok) setStatus(prev);
    setSavingStatus(false);
  };

  const toggleCheckKey = async (key: string) => {
    const prevSteps = checkedSteps;
    const prevStatus = status;
    const nextSteps = { ...checkedSteps, [key]: !checkedSteps[key] };
    const nextStatus: ApplicationStatus =
      status === "Not Started" ? "In Progress" : status;

    setCheckedSteps(nextSteps);
    setStatus(nextStatus);
    setSavingSteps(true);

    const ok = await persistShortlistState(nextSteps, nextStatus, aiRoadmap);
    if (!ok) {
      setCheckedSteps(prevSteps);
      setStatus(prevStatus);
    }
    setSavingSteps(false);
  };

  const handleGenerateAiRoadmap = async () => {
    setSyncError(null);
    setGeneratingRoadmap(true);
    try {
      const res = await fetch("/api/ai/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scholarship,
          profile,
          currentStage,
          currentDate: new Date().toISOString().slice(0, 10),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        source?: string;
        roadmap?: {
          summary: string;
          milestones: AiRoadmapMilestone[];
        };
        error?: string;
      };

      if (!res.ok || !data.ok || !data.roadmap) {
        setSyncError(data.error ?? "Failed to generate AI roadmap.");
        return;
      }

      setAiRoadmap(data.roadmap.milestones);
      setAiRoadmapSummary(data.roadmap.summary);
      setAiRoadmapSource(data.source ?? null);

      const nextStatus: ApplicationStatus =
        status === "Not Started" ? "In Progress" : status;
      setStatus(nextStatus);
      await persistShortlistState(
        checkedSteps,
        nextStatus,
        data.roadmap.milestones
      );
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : "Failed to generate AI roadmap."
      );
    } finally {
      setGeneratingRoadmap(false);
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(
        scholarship.officialContacts.admissions_email
      );
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const completedDocsCount = scholarship.requiredDocuments.filter((doc) =>
    Boolean(checkedSteps[doc.id])
  ).length;
  const totalDocsCount = scholarship.requiredDocuments.length;
  const docsProgress =
    totalDocsCount > 0
      ? Math.round((completedDocsCount / totalDocsCount) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Top Breadcrumb */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-indigo-600 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Eligibility Dashboard
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/cv-builder?scholarship=${encodeURIComponent(
              scholarship.slug || scholarship.id
            )}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <FileText className="h-3.5 w-3.5" />
            Build Tailored CV →
          </Link>

          {usingFallbackProfile && (
            <Link
              href="/?edit=1"
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
            >
              Using sample profile · Save yours →
            </Link>
          )}
        </div>
      </div>

      {syncError && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{syncError}</span>
        </div>
      )}

      {/* Main 2-Column Layout with Right-Side AI Discussion Helper */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px] xl:grid-cols-[1fr_410px]">
        <div className="space-y-6">
          {/* Hero Summary Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-3xl ring-1 ring-slate-200">
                  {scholarship.flagEmoji}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {scholarship.country}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        scholarship.scholarshipType === "NEED_BASED"
                          ? "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200"
                          : scholarship.scholarshipType === "HYBRID"
                          ? "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200"
                          : "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                      }`}
                    >
                      {scholarship.scholarshipType === "NEED_BASED"
                        ? "Need-Based"
                        : scholarship.scholarshipType === "HYBRID"
                        ? "Hybrid (Merit + Need)"
                        : "Merit-Based"}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                      {scholarship.degreeLevels.join(", ")}
                    </span>
                    <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-orange-800 ring-1 ring-inset ring-orange-200">
                      {priority.priorityLabel}
                    </span>
                  </div>
                  <h1 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                    {scholarship.name}
                  </h1>
                  <p className="text-xs text-slate-500 sm:text-sm">
                    {scholarship.universityOrBody}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <ChancesBadge
                  tier={matchResult.chancesTier}
                  score={matchResult.chancesScore}
                  eligible={matchResult.eligible}
                />

                <div className="flex items-center gap-1.5">
                  <select
                    value={status}
                    disabled={savingStatus}
                    onChange={(e) =>
                      handleStatusChange(e.target.value as ApplicationStatus)
                    }
                    aria-label="Application status"
                    className={`rounded-full border px-3 py-1 text-xs font-semibold outline-none transition ${
                      status === "Submitted"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : status === "In Progress"
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : status === "Shortlisted"
                        ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                        : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        Status: {opt}
                      </option>
                    ))}
                  </select>
                  {savingStatus && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                  )}
                </div>
              </div>
            </div>

            {/* Key Metrics Row */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <GraduationCap className="h-4 w-4 text-indigo-600" />
                  Tuition &amp; Fees
                </div>
                <div className="mt-1 text-base font-bold text-slate-900">
                  {scholarship.tuitionWaiverPercent}% Waiver
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {scholarship.applicationFeeLabel}
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Wallet className="h-4 w-4 text-emerald-600" />
                  Annual Stipend
                </div>
                <div className="mt-1 text-base font-bold text-slate-900">
                  {scholarship.annualStipendSummary}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Min {scholarship.minPercentage}% · {priority.deadlineBadgeText}
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Wallet className="h-4 w-4 text-amber-600" />
                  Upfront Buffer Needed
                </div>
                <div className="mt-1 text-base font-bold text-slate-900">
                  {formatINR(scholarship.upfrontBufferINR)}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Pre-arrival &amp; first month
                </div>
              </div>
            </div>

            {!matchResult.eligible && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertOctagon className="h-4 w-4 text-rose-600" />
                  Eligibility Hard Filter Alert
                </div>
                <ul className="mt-1.5 space-y-1">
                  {matchResult.hardFilterFailures.map((reason) => (
                    <li key={reason}>• {reason}</li>
                  ))}
                </ul>
              </div>
            )}

            {matchResult.urgentBlockers.length > 0 && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    {matchResult.urgentBlockers.map((blocker) => (
                      <p key={blocker} className="font-semibold">
                        {blocker}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 4-Tab Navigation */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm sm:flex sm:flex-wrap">
            {(
              [
                {
                  key: "overview",
                  label: "Overview & Acceptance",
                  icon: TrendingUp,
                },
                {
                  key: "guidance",
                  label: "Step-by-Step Guidance",
                  icon: ListChecks,
                },
                {
                  key: "documents",
                  label: `Document Checklist (${completedDocsCount}/${totalDocsCount})`,
                  icon: FileCheck2,
                },
                {
                  key: "contacts",
                  label: "Official Contacts",
                  icon: Building2,
                },
              ] as { key: DetailTab; label: string; icon: typeof TrendingUp }[]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: OVERVIEW & ACCEPTANCE */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-base font-bold text-slate-900">
                  Detailed Scholarship Overview
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  {scholarship.detailedOverview}
                </p>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                    <div className="text-xs font-semibold text-slate-500">
                      Estimated Acceptance &amp; Competition
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-900">
                      {scholarship.acceptanceRate}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      Competition Level:{" "}
                      <strong>{scholarship.competitionLevel}</strong>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                    <div className="text-xs font-semibold text-slate-500">
                      Living Cost Coverage
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">
                      {scholarship.livingCostCoverage}
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs text-slate-600">
                  <strong className="text-slate-800">
                    Upfront Buffer Breakdown:{" "}
                  </strong>
                  {scholarship.upfrontBufferBreakdown}
                </div>
              </section>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-indigo-600" />
                    <h2 className="text-base font-bold text-slate-900">
                      Important Dates
                    </h2>
                  </div>
                  <div className="space-y-3">
                    {scholarship.importantDates.map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {item.label}
                          </span>
                          <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                            {item.date}
                          </span>
                        </div>
                        {item.statusNote && (
                          <p className="mt-1 text-xs text-slate-500">
                            {item.statusNote}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BookOpenCheck className="h-5 w-5 text-indigo-600" />
                      <h2 className="text-base font-bold text-slate-900">
                        Required Exams
                      </h2>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      You: {profile.examReadiness}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {scholarship.requiredExams.map((exam) => (
                      <div
                        key={exam.name}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {exam.name}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              exam.mandatory
                                ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                                : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                            }`}
                          >
                            {exam.mandatory ? "Mandatory" : "Optional / Booster"}
                          </span>
                        </div>
                        <div className="mt-1 text-xs font-semibold text-indigo-700">
                          Target: {exam.requirement}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {exam.notes}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* TAB 2: STEP-BY-STEP GUIDANCE & AI PERSONALIZED ROADMAP */}
          {activeTab === "guidance" && (
            <div className="space-y-6">
              {/* Module 6: Generate My AI Roadmap */}
              <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-slate-50 p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                      <Sparkles className="h-3 w-3" />
                      Personalized AI Planner
                    </div>
                    <h2 className="mt-1.5 text-base font-bold text-slate-900">
                      Generate My AI Roadmap
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Tailors tests, cold-emails, LORs, SOPs, and visa steps to
                      today&apos;s date and {scholarship.deadlineLabel}.
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={currentStage}
                    onChange={(e) => setCurrentStage(e.target.value)}
                    placeholder="Current semester/year (e.g., BTech 6th Sem / Class 12 Term 2)"
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 sm:text-sm"
                  />
                  <button
                    type="button"
                    disabled={generatingRoadmap}
                    onClick={handleGenerateAiRoadmap}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60 sm:text-sm"
                  >
                    {generatingRoadmap ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Building Timeline...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        {aiRoadmap
                          ? "Regenerate My AI Roadmap"
                          : "Generate My AI Roadmap"}
                      </>
                    )}
                  </button>
                </div>

                {aiRoadmap && (
                  <div className="mt-5 space-y-3">
                    {aiRoadmapSummary && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-white px-3.5 py-2.5 text-xs text-slate-700">
                        <span>{aiRoadmapSummary}</span>
                        {aiRoadmapSource && (
                          <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                            {aiRoadmapSource}
                          </span>
                        )}
                      </div>
                    )}

                    {aiRoadmap.map((m) => {
                      const isDone = Boolean(checkedSteps[m.id]);
                      return (
                        <div
                          key={m.id}
                          className={`rounded-xl border p-4 transition ${
                            isDone
                              ? "border-emerald-200 bg-emerald-50/40"
                              : "border-slate-200 bg-white"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleCheckKey(m.id)}
                            className="flex w-full items-start gap-3 text-left"
                          >
                            <div className="mt-0.5 shrink-0">
                              {isDone ? (
                                <CheckSquare className="h-5 w-5 text-emerald-600" />
                              ) : (
                                <Square className="h-5 w-5 text-slate-400" />
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                                  {m.timeframe}
                                </span>
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                  {m.phase}
                                </span>
                              </div>
                              <div
                                className={`mt-1 text-sm font-bold ${
                                  isDone
                                    ? "text-slate-500 line-through"
                                    : "text-slate-900"
                                }`}
                              >
                                {m.title}
                              </div>
                              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                                {m.actionItems.map((item) => (
                                  <li key={item}>• {item}</li>
                                ))}
                              </ul>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Structured Step-by-Step Guidance */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ListChecks className="h-5 w-5 text-indigo-600" />
                    <h2 className="text-base font-bold text-slate-900">
                      Step-by-Step Application Guidance
                    </h2>
                  </div>
                  {savingSteps && (
                    <span className="inline-flex items-center gap-1 text-xs text-indigo-600">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Syncing...
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {scholarship.stepByStepGuidance.map((step) => {
                    const stepKey = `guide-step-${step.step_number}`;
                    const checked = Boolean(checkedSteps[stepKey]);
                    return (
                      <button
                        key={stepKey}
                        type="button"
                        onClick={() => toggleCheckKey(stepKey)}
                        className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${
                          checked
                            ? "border-emerald-200 bg-emerald-50/40"
                            : "border-slate-200 bg-slate-50/40 hover:border-indigo-200"
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          {checked ? (
                            <CheckSquare className="h-5 w-5 text-emerald-600" />
                          ) : (
                            <Square className="h-5 w-5 text-slate-400" />
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                                Step {step.step_number} · {step.phase}
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                              <Clock className="h-3 w-3" />
                              {step.estimated_time}
                            </span>
                          </div>
                          <div
                            className={`mt-1.5 text-sm font-bold ${
                              checked
                                ? "text-slate-500 line-through"
                                : "text-slate-900"
                            }`}
                          >
                            {step.title}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            {step.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Standard Month-by-Month Timeline */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-center gap-2">
                  <Milestone className="h-5 w-5 text-indigo-600" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Standard Cycle Timeline
                    </h2>
                    <p className="text-xs text-slate-500">
                      Typical milestones through {profile.targetIntake} intake
                    </p>
                  </div>
                </div>

                <div className="relative space-y-6 before:absolute before:bottom-2 before:left-3.5 before:top-2 before:w-0.5 before:bg-slate-200">
                  {scholarship.roadmapTimeline.map((milestone, index) => (
                    <div key={milestone.month} className="relative pl-10">
                      <div className="absolute left-0 top-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-indigo-600 text-xs font-bold text-white shadow-sm">
                        {index + 1}
                      </div>
                      <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                            {milestone.month}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                              PHASE_STYLES[milestone.phase] ??
                              "bg-slate-100 text-slate-700 ring-slate-200"
                            }`}
                          >
                            {milestone.phase}
                          </span>
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-slate-900">
                          {milestone.title}
                        </h3>
                        <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                          {milestone.tasks.map((task) => (
                            <li key={task} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
                              <span>{task}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: DOCUMENT CHECKLIST & SELECTION TIPS */}
          {activeTab === "documents" && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="h-5 w-5 text-indigo-600" />
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900">
                          Required Documents Checklist
                        </h2>
                        {savingSteps && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Syncing...
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        Synced automatically to your account in Supabase
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-sm font-bold text-indigo-700">
                      {completedDocsCount} / {totalDocsCount} Ready
                    </span>
                    <div className="mt-1 h-2 w-32 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${docsProgress}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  {scholarship.requiredDocuments.map((doc) => {
                    const checked = Boolean(checkedSteps[doc.id]);
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => toggleCheckKey(doc.id)}
                        className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                          checked
                            ? "border-emerald-200 bg-emerald-50/40"
                            : "border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50/60"
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          {checked ? (
                            <CheckSquare className="h-5 w-5 text-emerald-600" />
                          ) : (
                            <Square className="h-5 w-5 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-sm font-semibold ${
                                checked
                                  ? "text-slate-500 line-through"
                                  : "text-slate-900"
                              }`}
                            >
                              {doc.title}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                CATEGORY_STYLES[doc.category] ??
                                "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {doc.category}
                            </span>
                            {doc.critical && !profile.hasPassport && (
                              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                Urgent Blocker
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            <strong className="text-slate-700">
                              India Tip:{" "}
                            </strong>
                            {doc.indiaTip}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Selection Tips */}
              <section className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-5 shadow-sm sm:p-6">
                <div className="mb-3 flex items-center gap-2">
                  <Lightbulb className="h-5 w-5 text-amber-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Selection &amp; AdCom Tips
                  </h2>
                </div>
                <ul className="space-y-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
                  {scholarship.selectionTips.map((tip) => (
                    <li key={tip} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {/* TAB 4: OFFICIAL CONTACTS */}
          {activeTab === "contacts" && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <Building2 className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Official Portals &amp; International Admissions Contacts
                </h2>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Admissions / Helpdesk Contact
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Mail className="h-4 w-4 text-indigo-600" />
                      <span>{scholarship.officialContacts.admissions_email}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Contact
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <a
                    href={scholarship.officialContacts.official_portal}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-indigo-300 hover:bg-indigo-50/30"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-500">
                        Official Scholarship Portal
                      </div>
                      <div className="mt-0.5 truncate text-sm font-bold text-indigo-700">
                        Open Portal
                      </div>
                    </div>
                    <ExternalLink className="h-4 w-4 text-indigo-600" />
                  </a>

                  <a
                    href={scholarship.officialContacts.helpdesk_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-indigo-300 hover:bg-indigo-50/30"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-500">
                        Helpdesk / Contact Page
                      </div>
                      <div className="mt-0.5 truncate text-sm font-bold text-indigo-700">
                        Visit Helpdesk
                      </div>
                    </div>
                    <ExternalLink className="h-4 w-4 text-indigo-600" />
                  </a>
                </div>

                <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-xs leading-relaxed text-indigo-950">
                  <strong>International Office Note: </strong>
                  {scholarship.officialContacts.international_office_note}
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Right Side AI Discussion Helper */}
        <AiAdvisorDrawer
          scholarship={scholarship}
          profile={profile}
          matchResult={matchResult}
        />
      </div>
    </div>
  );
}
