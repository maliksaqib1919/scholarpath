import Link from "next/link";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  Coins,
  GraduationCap,
  Loader2,
  Wallet,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import { MatchResult } from "@/lib/types";
import { ChancesBadge } from "./ChancesBadge";

interface ScholarshipCardProps {
  result: MatchResult;
  shortlisted: boolean;
  shortlistSaving?: boolean;
  onToggleShortlist: (result: MatchResult) => void;
}

export function ScholarshipCard({
  result,
  shortlisted,
  shortlistSaving = false,
  onToggleShortlist,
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

  return (
    <article
      className={`group flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition-all hover:shadow-md sm:p-6 ${
        eligible
          ? "border-slate-200 hover:border-indigo-300"
          : "border-rose-200/80 bg-rose-50/10"
      }`}
    >
      <div>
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

        {/* Summary */}
        <p className="mt-3.5 text-sm leading-relaxed text-slate-600">
          {scholarship.summary}
        </p>

        {/* Key Financial & Benefit Metrics */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <GraduationCap className="h-3.5 w-3.5 text-indigo-600" />
              Tuition Waiver
            </div>
            <div className="mt-1 text-sm font-bold text-slate-900">
              {scholarship.tuitionWaiverPercent}% Waiver
            </div>
            <div className="mt-0.5 truncate text-[11px] text-slate-500">
              {scholarship.applicationFeeLabel}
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
              Upfront Buffer Needed
            </div>
            <div className="mt-1 text-sm font-bold text-slate-900">
              {formatINR(scholarship.upfrontBufferINR)}
            </div>
            <div className="mt-0.5 truncate text-[11px] text-slate-500">
              Visa, docs & initial stay
            </div>
          </div>
        </div>

        {/* Hard Filter Failure Alerts */}
        {!eligible && hardFilterFailures.length > 0 && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/80 p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
              <AlertOctagon className="h-4 w-4 shrink-0 text-rose-600" />
              <span>Hard Filter Gap</span>
            </div>
            <ul className="mt-1.5 space-y-1 text-xs text-rose-700">
              {hardFilterFailures.map((reason) => (
                <li key={reason}>• {reason}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Urgent Blockers (e.g., Missing Passport) */}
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
        <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/50 p-3">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>
              Weighted Score Breakdown (
              {isNeedBased ? "Need-Based" : isHybrid ? "Hybrid" : "Merit-Based"})
            </span>
            <span className="inline-flex items-center gap-1 text-slate-600">
              <CalendarClock className="h-3 w-3" />
              {scholarship.deadlineLabel}
            </span>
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

      {/* Footer CTA */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          {eligible ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Passed hard eligibility filters</span>
            </>
          ) : (
            <span className="font-medium text-rose-700">
              Review gap & roadmap options
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={shortlistSaving}
            onClick={() => onToggleShortlist(result)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-60 sm:text-sm ${
              shortlisted
                ? "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
            }`}
          >
            {shortlistSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Bookmark
                className={`h-4 w-4 ${shortlisted ? "fill-indigo-600" : ""}`}
              />
            )}
            <span>{shortlisted ? "Saved" : "Save"}</span>
          </button>

          <Link
            href={`/scholarships/${scholarship.slug || scholarship.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 sm:text-sm"
          >
            View Roadmap
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
