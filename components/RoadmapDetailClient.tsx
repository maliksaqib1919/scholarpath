"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookOpenCheck,
  Calendar,
  CheckSquare,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  Loader2,
  Milestone,
  Square,
  Wallet,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import { evaluateScholarship } from "@/lib/matching-engine";
import { DEFAULT_SAMPLE_PROFILE } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import { removeShortlist, saveShortlist } from "@/lib/supabase/db";
import { Scholarship, StudentProfile } from "@/lib/types";
import { AiAdvisorDrawer } from "./AiAdvisorDrawer";
import { ChancesBadge } from "./ChancesBadge";

interface RoadmapDetailClientProps {
  userId: string;
  scholarship: Scholarship;
  initialProfile: StudentProfile | null;
  initialShortlisted: boolean;
  initialCheckedDocs: Record<string, boolean>;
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

export function RoadmapDetailClient({
  userId,
  scholarship,
  initialProfile,
  initialShortlisted,
  initialCheckedDocs,
}: RoadmapDetailClientProps) {
  const profile = initialProfile ?? DEFAULT_SAMPLE_PROFILE;
  const usingFallbackProfile = !initialProfile;

  const [shortlisted, setShortlisted] = useState(initialShortlisted);
  const [checkedDocs, setCheckedDocs] =
    useState<Record<string, boolean>>(initialCheckedDocs);
  const [savingShortlist, setSavingShortlist] = useState(false);
  const [savingDocs, setSavingDocs] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const matchResult = useMemo(
    () => evaluateScholarship(profile, scholarship),
    [profile, scholarship]
  );

  const handleToggleShortlist = async () => {
    setSyncError(null);
    setSavingShortlist(true);
    const supabase = createClient();

    try {
      if (shortlisted) {
        const prevShortlisted = shortlisted;
        setShortlisted(false);
        const { error } = await removeShortlist(
          supabase,
          userId,
          scholarship.id
        );
        if (error) {
          setShortlisted(prevShortlisted);
          setSyncError(`Could not remove shortlist: ${error}`);
        }
      } else {
        const prevShortlisted = shortlisted;
        setShortlisted(true);
        const { error } = await saveShortlist(
          supabase,
          userId,
          scholarship.id,
          checkedDocs,
          {
            calculatedScore: matchResult.chancesScore,
            chancesLabel: matchResult.chancesTier,
          }
        );
        if (error) {
          setShortlisted(prevShortlisted);
          setSyncError(`Could not save shortlist: ${error}`);
        }
      }
    } finally {
      setSavingShortlist(false);
    }
  };

  const toggleDoc = async (docId: string) => {
    setSyncError(null);
    const previousDocs = checkedDocs;
    const previousShortlisted = shortlisted;
    const nextDocs = { ...checkedDocs, [docId]: !checkedDocs[docId] };

    setCheckedDocs(nextDocs);
    if (!shortlisted) {
      setShortlisted(true);
    }
    setSavingDocs(true);

    try {
      const supabase = createClient();
      const { error } = await saveShortlist(
        supabase,
        userId,
        scholarship.id,
        nextDocs,
        {
          calculatedScore: matchResult.chancesScore,
          chancesLabel: matchResult.chancesTier,
        }
      );
      if (error) {
        setCheckedDocs(previousDocs);
        setShortlisted(previousShortlisted);
        setSyncError(`Could not sync checklist to Supabase: ${error}`);
      }
    } finally {
      setSavingDocs(false);
    }
  };

  const completedDocsCount = scholarship.requiredDocuments.filter(
    (doc) => Boolean(checkedDocs[doc.id])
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

        {usingFallbackProfile && (
          <Link
            href="/?edit=1"
            className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
          >
            Using sample UG profile · Save yours →
          </Link>
        )}
      </div>

      {syncError && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{syncError}</span>
        </div>
      )}

      {/* Main 2-Column Layout with Right-Side AI Advisor */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px] xl:grid-cols-[1fr_410px]">
        <div className="space-y-6">
          {/* Hero Scholarship Summary Card */}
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

                <button
                  type="button"
                  disabled={savingShortlist}
                  onClick={handleToggleShortlist}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
                    shortlisted
                      ? "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                      : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                  }`}
                >
                  {savingShortlist ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Bookmark
                      className={`h-3.5 w-3.5 ${
                        shortlisted ? "fill-indigo-600" : ""
                      }`}
                    />
                  )}
                  <span>{shortlisted ? "Shortlisted" : "Save"}</span>
                </button>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              {scholarship.stipendDetails}
            </p>

            {/* Quick Financial Summary */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <GraduationCap className="h-4 w-4 text-indigo-600" />
                  Tuition & Fees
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
                  Annual Stipend & Perks
                </div>
                <div className="mt-1 text-base font-bold text-slate-900">
                  {scholarship.annualStipendSummary}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Min Percentage: {scholarship.minPercentage}%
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
                  Pre-arrival & first month
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-600">
              <strong className="text-slate-800">
                Upfront Buffer Breakdown:{" "}
              </strong>
              {scholarship.upfrontBufferBreakdown}
            </div>

            {/* Hard Filter / Urgent Blockers */}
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

            <div className="mt-4 flex justify-end">
              <a
                href={scholarship.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Official Scholarship Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </section>

          {/* Important Dates & Required Exams */}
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

          {/* Interactive Required Documents Checklist */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-indigo-600" />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">
                      Required Documents Checklist
                    </h2>
                    {savingDocs && (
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
                const checked = Boolean(checkedDocs[doc.id]);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => toggleDoc(doc.id)}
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
                        <strong className="text-slate-700">India Tip: </strong>
                        {doc.indiaTip}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Month-by-Month Roadmap Timeline */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-2">
              <Milestone className="h-5 w-5 text-indigo-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Month-by-Month Roadmap Timeline
                </h2>
                <p className="text-xs text-slate-500">
                  Structured action plan from Dec 2026 through Sept 2027 intake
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

        {/* Right Side AI Advisor Panel / Drawer */}
        <AiAdvisorDrawer
          scholarship={scholarship}
          profile={profile}
          matchResult={matchResult}
        />
      </div>
    </div>
  );
}
