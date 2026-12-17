import Link from "next/link";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Coins,
  GitCompare,
  GraduationCap,
  Loader2,
  Sparkles,
  Wallet,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import type {
  AiPriorityInfo,
  ApplicationStatus,
  MatchResult,
  PriorityTier,
} from "@/lib/types";
import { ChancesBadge } from "./ChancesBadge";

interface ScholarshipCardProps {
  result: MatchResult;
  priority: AiPriorityInfo;
  status: ApplicationStatus;
  statusSaving?: boolean;
  onStatusChange: (result: MatchResult, nextStatus: ApplicationStatus) => void;
  isCompared: boolean;
  compareDisabled?: boolean;
  onToggleCompare: (slug: string) => void;
}

const PRIORITY_STYLES: Record<PriorityTier, string> = {
  MUST_APPLY: "bg-orange-50 text-orange-800 ring-orange-200",
  STRONG_MATCH: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  DREAM_REACH: "bg-violet-50 text-violet-800 ring-violet-200",
  SAFE_BACKUP: "bg-sky-50 text-sky-800 ring-sky-200",
};

const STATUS_OPTIONS: ApplicationStatus[] = [
  "Not Started",
  "Shortlisted",
  "In Progress",
  "Submitted",
];

export function ScholarshipCard({
  result,
  priority,
  status,
  statusSaving = false,
  onStatusChange,
  isCompared,
  compareDisabled = false,
  onToggleCompare,
}: ScholarshipCardProps) {
  const {
    scholarship,
    eligible,
    hardFilterFailures,
    urgentBlockers,
    chancesScore,
    chancesTier,
    scoreBreakdown,
  } = result;

  const sType = scholarship.scholarshipType;
  const isNeedBased = sType === "NEED_BASED";
  const isHybrid = sType === "HYBRID";

  const breakdownRows = isNeedBased
    ? [
        { label: "Income (40%)", value: scoreBreakdown.incomeScore },
        { label: "Exam (30%)", value: scoreBreakdown.examScore },
        { label: "Academics (20%)", value: scoreBreakdown.academicsScore },
        { label: "Profile (10%)", value: scoreBreakdown.profileScore },
      ]
    : isHybrid
    ? [
        { label: "Academics (30%)", value: scoreBreakdown.academicsScore },
        { label: "Income (25%)", value: scoreBreakdown.incomeScore },
        { label: "Exam (25%)", value: scoreBreakdown.examScore },
        { label: "Profile (20%)", value: scoreBreakdown.profileScore },
      ]
    : [
        { label: "Academics (40%)", value: scoreBreakdown.academicsScore },
        { label: "Profile (30%)", value: scoreBreakdown.profileScore },
        { label: "Exam (25%)", value: scoreBreakdown.examScore },
        { label: "Income (5%)", value: scoreBreakdown.incomeScore },
      ];

  const isUrgentDeadline =
    priority.daysLeft !== null && priority.daysLeft <= 45;

  return (
    <article
      className={`group flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition-all hover:shadow-md sm:p-6 ${
        isCompared
          ? "border-indigo-500 ring-2 ring-indigo-500/15"
          : eligible
          ? "border-slate-200 hover:border-indigo-300"
          : "border-rose-200/80 bg-rose-50/10"
      }`}
    >
      <div>
        {/* Priority + Deadline Strip */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${
              PRIORITY_STYLES[priority.priorityTier]
            }`}
          >
            {priority.priorityLabel}
          </span>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
                isUrgentDeadline
                  ? "bg-rose-50 text-rose-700 ring-rose-200"
                  : "bg-slate-100 text-slate-700 ring-slate-200"
              }`}
            >
              <CalendarClock className="h-3 w-3" />
              {priority.deadlineBadgeText}
            </span>

            <button
              type="button"
              disabled={!isCompared && compareDisabled}
              onClick={() => onToggleCompare(scholarship.slug || scholarship.id)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                isCompared
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
              }`}
            >
              <GitCompare className="h-3 w-3" />
              {isCompared ? "Comparing" : "Compare"}
            </button>
          </div>
        </div>

        {/* Card Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-2xl ring-1 ring-slate-200/70">
              {scholarship.flagEmoji}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {scholarship.country}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                  {scholarship.degreeLevels.join("/")}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isNeedBased
                      ? "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200"
                      : isHybrid
                      ? "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200"
                      : "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                  }`}
                >
                  {isNeedBased
                    ? "Need-Based"
                    : isHybrid
                    ? "Hybrid"
                    : "Merit-Based"}
                </span>
              </div>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 group-hover:text-indigo-700">
                {scholarship.name}
              </h2>
              <p className="text-xs text-slate-500">
                {scholarship.universityOrBody}
              </p>
            </div>
          </div>

          <ChancesBadge
            tier={chancesTier}
            score={chancesScore}
            eligible={eligible}
          />
        </div>

        {/* 1-Line AI Reason */}
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/40 px-3 py-2 text-xs text-slate-700">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
          <span>{priority.aiReason}</span>
        </div>

        {/* Dynamic Exam Micro-Badges */}
        {result.examMatch.microBadges.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {result.examMatch.microBadges.map((badge) => (
              <span
                key={badge.text}
                className={`inline-flex items-center rounded-lg px-2 py-1 text-[11px] font-semibold ring-1 ring-inset ${
                  badge.status === "pass"
                    ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                    : badge.status === "warn"
                    ? "bg-amber-50 text-amber-800 ring-amber-200"
                    : "bg-sky-50 text-sky-800 ring-sky-200"
                }`}
              >
                {badge.text}
              </span>
            ))}
          </div>
        )}

        {/* Key Financial & Benefit Metrics */}
        <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <GraduationCap className="h-3.5 w-3.5 text-indigo-600" />
              Tuition Waiver
            </div>
            <div className="mt-1 text-sm font-bold text-slate-900">
              {scholarship.tuitionWaiverPercent}% Waiver
            </div>
            <div className="mt-0.5 truncate text-[11px] text-slate-500">
              {scholarship.acceptanceRate}
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <Coins className="h-3.5 w-3.5 text-emerald-600" />
              Annual Stipend
            </div>
            <div className="mt-1 text-sm font-bold text-slate-900">
              {scholarship.annualStipendSummary}
            </div>
            <div className="mt-0.5 truncate text-[11px] text-slate-500">
              Exam: {scholarship.primaryExamLabel}
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <Wallet className="h-3.5 w-3.5 text-amber-600" />
              Upfront Buffer
            </div>
            <div className="mt-1 text-sm font-bold text-slate-900">
              {formatINR(scholarship.upfrontBufferINR)}
            </div>
            <div className="mt-0.5 truncate text-[11px] text-slate-500">
              {scholarship.competitionLevel} competition
            </div>
          </div>
        </div>

        {/* Hard Filter Failure Alerts */}
        {!eligible && hardFilterFailures.length > 0 && (
          <div className="mt-3.5 rounded-xl border border-rose-200 bg-rose-50/80 p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
              <AlertOctagon className="h-4 w-4 shrink-0 text-rose-600" />
              <span>Hard Filter Gap</span>
            </div>
            <ul className="mt-1 space-y-1 text-xs text-rose-700">
              {hardFilterFailures.map((reason) => (
                <li key={reason}>• {reason}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Urgent Blockers */}
        {urgentBlockers.length > 0 && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/90 p-3">
            <div className="flex items-start gap-2 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="space-y-1">
                {urgentBlockers.map((blocker) => (
                  <p key={blocker} className="font-medium leading-snug">
                    {blocker}
                  </p>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Weighted Score Breakdown */}
        <div className="mt-3.5 rounded-xl border border-slate-100 bg-slate-50/50 p-3">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>
              Score Breakdown (
              {isNeedBased ? "Need-Based" : isHybrid ? "Hybrid" : "Merit-Based"})
            </span>
            <span className="text-slate-600">{scholarship.deadlineLabel}</span>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
            {breakdownRows.map((item) => (
              <div key={item.label}>
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>{item.label}</span>
                  <span className="font-semibold text-slate-800">
                    {item.value}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${item.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer: Application Status Tracker + Roadmap Link */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-500">
            Status:
          </span>
          <div className="relative flex items-center">
            <select
              value={status}
              disabled={statusSaving}
              onChange={(e) =>
                onStatusChange(result, e.target.value as ApplicationStatus)
              }
              aria-label={`Application status for ${scholarship.name}`}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none transition disabled:opacity-60 ${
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
                  {opt}
                </option>
              ))}
            </select>
            {statusSaving && (
              <Loader2 className="ml-1.5 h-3.5 w-3.5 animate-spin text-indigo-600" />
            )}
          </div>
          {eligible && (
            <CheckCircle2 className="hidden h-4 w-4 text-emerald-600 sm:inline-block" />
          )}
        </div>

        <Link
          href={`/scholarships/${scholarship.slug || scholarship.id}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 sm:text-sm"
        >
          View Roadmap
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}
