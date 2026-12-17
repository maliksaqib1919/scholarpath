"use client";

import Link from "next/link";
import {
  Award,
  BookOpenCheck,
  Briefcase,
  Building2,
  ExternalLink,
  FileText,
  GraduationCap,
  MapPin,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import type { Scholarship, UniversityMatchResult } from "@/lib/types";

interface UniversityDetailModalProps {
  match: UniversityMatchResult | null;
  scholarshipMap: Record<string, Scholarship>;
  onClose: () => void;
}

export function UniversityDetailModal({
  match,
  scholarshipMap,
  onClose,
}: UniversityDetailModalProps) {
  if (!match) return null;
  const { university: u, admissionChance, category, categoryLabel, examStatusText } =
    match;

  const firstLinkedSlug = u.linked_scholarships[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="uni-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                {u.qs_world_ranking}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {u.subject_ranking}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  category === "SAFE"
                    ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                    : category === "TARGET"
                    ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                    : "bg-rose-50 text-rose-800 ring-1 ring-rose-200"
                }`}
              >
                {categoryLabel} · {admissionChance}%
              </span>
            </div>
            <h2
              id="uni-modal-title"
              className="mt-2 text-xl font-bold text-slate-900"
            >
              {u.name}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5" />
              {u.city}, {u.country} · Levels: {u.degree_levels.join(", ")} ·
              Acceptance: {u.acceptance_rate}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close university modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* ROI & Tuition Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Wallet className="h-4 w-4 text-indigo-600" />
                Tuition Fee Range
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {u.tuition_fee_range}
              </div>
              {u.is_low_tuition && (
                <span className="mt-1 inline-block rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  Low / Free Public Tuition
                </span>
              )}
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                Avg Starting Package
              </div>
              <div className="mt-1 text-sm font-bold text-emerald-800">
                {u.avg_starting_package}
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Briefcase className="h-4 w-4 text-sky-600" />
                Placement Rate
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {u.placement_rate}
              </div>
            </div>
          </div>

          {/* Admission Requirements */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <BookOpenCheck className="h-4 w-4 text-indigo-600" />
                Admission &amp; Exam Requirements
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                {examStatusText}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 sm:grid-cols-4">
              <div>
                <span className="text-slate-500">Min Academics:</span>{" "}
                <strong>{u.min_gpa_percent}%</strong>
              </div>
              <div>
                <span className="text-slate-500">IELTS Min:</span>{" "}
                <strong>{u.exam_requirements.ielts_min ?? "Varies"}</strong>
              </div>
              <div>
                <span className="text-slate-500">TOEFL Min:</span>{" "}
                <strong>{u.exam_requirements.toefl_min ?? "Varies"}</strong>
              </div>
              <div>
                <span className="text-slate-500">SAT / GRE / CEnT-S:</span>{" "}
                <strong>
                  {u.exam_requirements.sat_min
                    ? `SAT ${u.exam_requirements.sat_min}+`
                    : u.exam_requirements.gre_min
                    ? `GRE ${u.exam_requirements.gre_min}+`
                    : u.exam_requirements.cents_min
                    ? `CEnT-S ${u.exam_requirements.cents_min}+`
                    : "Optional"}
                </strong>
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              {u.exam_requirements.notes}
            </p>
          </section>

          {/* Top Recruiters */}
          <section>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Building2 className="h-4 w-4 text-indigo-600" />
              Top Graduate Recruiters
            </div>
            <div className="flex flex-wrap gap-2">
              {u.top_recruiters.map((company) => (
                <span
                  key={company}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800"
                >
                  {company}
                </span>
              ))}
            </div>
          </section>

          {/* Linked Scholarships */}
          <section>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Award className="h-4 w-4 text-indigo-600" />
              Linked Scholarships ({u.linked_scholarships.length})
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {u.linked_scholarships.map((slug) => {
                const sch = scholarshipMap[slug];
                return (
                  <Link
                    key={slug}
                    href={`/scholarships/${slug}`}
                    className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 transition hover:bg-indigo-100/70"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-indigo-900">
                        {sch ? sch.name : slug}
                      </div>
                      <div className="text-[11px] text-indigo-700">
                        {sch
                          ? `${sch.tuitionWaiverPercent}% waiver · ${sch.annualStipendSummary}`
                          : "View scholarship roadmap"}
                      </div>
                    </div>
                    <GraduationCap className="ml-2 h-4 w-4 shrink-0 text-indigo-600" />
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <a
            href={u.official_website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Official University Website
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <div className="flex items-center gap-2">
            {firstLinkedSlug && (
              <Link
                href={`/cv-builder?scholarship=${encodeURIComponent(
                  firstLinkedSlug
                )}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <FileText className="h-3.5 w-3.5" />
                Build CV for {u.name.split(" ")[0]}
              </Link>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
