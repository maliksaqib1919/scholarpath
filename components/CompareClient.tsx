"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  ExternalLink,
  GitCompare,
  Loader2,
  Plus,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { ChancesBadge } from "@/components/ChancesBadge";
import { formatINR } from "@/lib/format";
import { evaluateScholarship } from "@/lib/matching-engine";
import { computeAiPriority } from "@/lib/priority-engine";
import { DEFAULT_SAMPLE_PROFILE } from "@/lib/storage";
import type { Scholarship, StudentProfile } from "@/lib/types";

const COMPARE_STORAGE_KEY = "scholarpath_compare_slugs_v1";

interface CompareVerdict {
  winnerSlug: string;
  winnerName: string;
  headline: string;
  rationale: string;
  ranking: Array<{
    slug: string;
    name: string;
    rank: number;
    reason: string;
  }>;
  immediateNextStep: string;
}

interface CompareClientProps {
  scholarships: Scholarship[];
  initialProfile: StudentProfile | null;
  initialIdsFromUrl: string[];
}

export function CompareClient({
  scholarships,
  initialProfile,
  initialIdsFromUrl,
}: CompareClientProps) {
  const profile = initialProfile ?? DEFAULT_SAMPLE_PROFILE;

  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(() => {
    if (initialIdsFromUrl.length > 0) return initialIdsFromUrl.slice(0, 4);
    return [];
  });
  const [addSlug, setAddSlug] = useState("");
  const [verdict, setVerdict] = useState<CompareVerdict | null>(null);
  const [verdictSource, setVerdictSource] = useState<string | null>(null);
  const [loadingVerdict, setLoadingVerdict] = useState(false);
  const [verdictError, setVerdictError] = useState<string | null>(null);

  useEffect(() => {
    if (initialIdsFromUrl.length > 0) {
      try {
        window.localStorage.setItem(
          COMPARE_STORAGE_KEY,
          JSON.stringify(initialIdsFromUrl.slice(0, 4))
        );
      } catch {
        // ignore
      }
      return;
    }

    try {
      const raw = window.localStorage.getItem(COMPARE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSelectedSlugs(parsed.slice(0, 4));
          return;
        }
      }
    } catch {
      // ignore
    }

    // Default to top 2 scholarships matching the user's target level
    const matching = scholarships
      .filter((s) => s.degreeLevels.includes(profile.targetLevel))
      .slice(0, 2);
    if (matching.length >= 2) {
      setSelectedSlugs(matching.map((s) => s.slug));
    } else if (scholarships.length >= 2) {
      setSelectedSlugs(scholarships.slice(0, 2).map((s) => s.slug));
    }
  }, [initialIdsFromUrl, profile.targetLevel, scholarships]);

  const updateSlugs = (next: string[]) => {
    setSelectedSlugs(next);
    setVerdict(null);
    try {
      window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const compared = useMemo(() => {
    return selectedSlugs
      .map((slug) =>
        scholarships.find((s) => s.slug === slug || s.id === slug)
      )
      .filter((s): s is Scholarship => Boolean(s))
      .map((s) => {
        const match = evaluateScholarship(profile, s);
        const priority = computeAiPriority(match, profile);
        return { scholarship: s, match, priority };
      });
  }, [selectedSlugs, scholarships, profile]);

  const availableToAdd = useMemo(
    () =>
      scholarships.filter(
        (s) => !selectedSlugs.includes(s.slug) && !selectedSlugs.includes(s.id)
      ),
    [scholarships, selectedSlugs]
  );

  const handleGetVerdict = async () => {
    if (compared.length < 2) return;
    setVerdictError(null);
    setLoadingVerdict(true);
    try {
      const res = await fetch("/api/ai/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          scholarships: compared.map((c) => c.scholarship),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        source?: string;
        verdict?: CompareVerdict;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.verdict) {
        setVerdictError(data.error ?? "Failed to generate comparison verdict.");
        return;
      }

      setVerdict(data.verdict);
      setVerdictSource(data.source ?? null);
    } catch (err) {
      setVerdictError(
        err instanceof Error ? err.message : "Network error generating verdict."
      );
    } finally {
      setLoadingVerdict(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            <GitCompare className="h-6 w-6 text-indigo-600" />
            Side-by-Side Scholarship Compare
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Compare 2 to 4 scholarships across stipends, living coverage,
            acceptance rates, deadlines, and AI Priority.
          </p>
        </div>

        <button
          type="button"
          disabled={compared.length < 2 || loadingVerdict}
          onClick={handleGetVerdict}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
        >
          {loadingVerdict ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing Tradeoffs...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Get AI Comparison Verdict
            </>
          )}
        </button>
      </div>

      {/* Add / Manage Compared Scholarships */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">
            Selected ({compared.length}/4):
          </span>
          {compared.map(({ scholarship }) => (
            <span
              key={scholarship.slug}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-900"
            >
              <span>{scholarship.flagEmoji}</span>
              <span>{scholarship.shortName}</span>
              <button
                type="button"
                onClick={() =>
                  updateSlugs(
                    selectedSlugs.filter((s) => s !== scholarship.slug)
                  )
                }
                className="rounded p-0.5 text-indigo-600 hover:bg-indigo-100"
                aria-label={`Remove ${scholarship.name}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>

        {compared.length < 4 && availableToAdd.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              value={addSlug}
              onChange={(e) => setAddSlug(e.target.value)}
              className="max-w-[260px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500 focus:bg-white"
            >
              <option value="">+ Add scholarship to compare...</option>
              {availableToAdd.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name} ({s.country} · {s.degreeLevels.join("/")})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!addSlug}
              onClick={() => {
                if (addSlug && !selectedSlugs.includes(addSlug)) {
                  updateSlugs([...selectedSlugs, addSlug]);
                  setAddSlug("");
                }
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-600 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        )}
      </section>

      {verdictError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{verdictError}</span>
        </div>
      )}

      {/* AI Comparison Verdict Card */}
      {verdict && (
        <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/90 via-white to-slate-50 p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                    AI Comparison Verdict
                  </span>
                  {verdictSource && (
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                      {verdictSource}
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  {verdict.headline}
                </h2>
              </div>
            </div>

            <Link
              href={`/scholarships/${verdict.winnerSlug}`}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Open Top Pick Roadmap →
            </Link>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            {verdict.rationale}
          </p>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {verdict.ranking.map((item) => (
              <div
                key={item.slug}
                className={`rounded-xl border p-3 ${
                  item.rank === 1
                    ? "border-indigo-300 bg-white shadow-sm"
                    : "border-slate-200 bg-white/80"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700">
                  <Award className="h-3.5 w-3.5" />
                  Rank #{item.rank}
                </div>
                <div className="mt-1 text-xs font-bold text-slate-900">
                  {item.name}
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-600">
                  {item.reason}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
            <strong>Immediate Next Step: </strong>
            {verdict.immediateNextStep}
          </div>
        </section>
      )}

      {/* Side-by-Side Comparison Table */}
      {compared.length < 2 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">
            Select at least 2 scholarships above (or from the Dashboard) to
            compare side by side.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs sm:text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="sticky left-0 z-10 w-36 min-w-[136px] bg-slate-50 px-3 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)] sm:w-44 sm:px-4">
                  Comparison Factor
                </th>
                {compared.map(({ scholarship }) => (
                  <th
                    key={scholarship.slug}
                    className="min-w-[230px] px-4 py-4 align-top"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{scholarship.flagEmoji}</span>
                      <div>
                        <Link
                          href={`/scholarships/${scholarship.slug}`}
                          className="text-sm font-bold text-slate-900 hover:text-indigo-600"
                        >
                          {scholarship.name}
                        </Link>
                        <div className="text-xs font-normal text-slate-500">
                          {scholarship.universityOrBody}
                        </div>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              <tr>
                <td className="sticky left-0 z-10 bg-white px-3 py-3.5 font-semibold text-slate-700 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)] sm:px-4">
                  AI Priority &amp; Chances
                </td>
                {compared.map(({ scholarship, match, priority }) => (
                  <td key={scholarship.slug} className="px-4 py-3.5 align-top">
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-900">
                        {priority.priorityLabel} ({priority.priorityScore}/100)
                      </div>
                      <ChancesBadge
                        tier={match.chancesTier}
                        score={match.chancesScore}
                        eligible={match.eligible}
                      />
                      <p className="text-xs text-slate-500">
                        {priority.aiReason}
                      </p>
                    </div>
                  </td>
                ))}
              </tr>

              <tr>
                <td className="sticky left-0 z-10 bg-white px-3 py-3.5 font-semibold text-slate-700 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)] sm:px-4">
                  Country &amp; Level
                </td>
                {compared.map(({ scholarship }) => (
                  <td key={scholarship.slug} className="px-4 py-3.5 text-xs">
                    <span className="font-semibold text-slate-900">
                      {scholarship.country}
                    </span>{" "}
                    · {scholarship.degreeLevels.join("/")} ·{" "}
                    <span className="font-medium text-indigo-700">
                      {scholarship.scholarshipType}
                    </span>
                  </td>
                ))}
              </tr>

              <tr>
                <td className="sticky left-0 z-10 bg-white px-3 py-3.5 font-semibold text-slate-700 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)] sm:px-4">
                  Stipend &amp; Tuition
                </td>
                {compared.map(({ scholarship }) => (
                  <td key={scholarship.slug} className="px-4 py-3.5 text-xs">
                    <div className="font-bold text-slate-900">
                      {scholarship.tuitionWaiverPercent}% Tuition Waiver
                    </div>
                    <div className="mt-1 text-emerald-700 font-semibold">
                      {scholarship.annualStipendSummary}
                    </div>
                    <div className="mt-1 text-slate-500">
                      Fee: {scholarship.applicationFeeLabel}
                    </div>
                  </td>
                ))}
              </tr>

              <tr>
                <td className="sticky left-0 z-10 bg-white px-3 py-3.5 font-semibold text-slate-700 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)] sm:px-4">
                  Living Cost &amp; Upfront Buffer
                </td>
                {compared.map(({ scholarship }) => (
                  <td key={scholarship.slug} className="px-4 py-3.5 text-xs">
                    <div className="font-bold text-slate-900">
                      Buffer: {formatINR(scholarship.upfrontBufferINR)}
                    </div>
                    <p className="mt-1 text-slate-600">
                      {scholarship.livingCostCoverage}
                    </p>
                  </td>
                ))}
              </tr>

              <tr>
                <td className="sticky left-0 z-10 bg-white px-3 py-3.5 font-semibold text-slate-700 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)] sm:px-4">
                  Acceptance &amp; Competition
                </td>
                {compared.map(({ scholarship }) => (
                  <td key={scholarship.slug} className="px-4 py-3.5 text-xs">
                    <div className="font-bold text-slate-900">
                      {scholarship.acceptanceRate}
                    </div>
                    <div className="mt-1 text-slate-600">
                      Competition: <strong>{scholarship.competitionLevel}</strong>{" "}
                      · Min {scholarship.minPercentage}%
                    </div>
                  </td>
                ))}
              </tr>

              <tr>
                <td className="sticky left-0 z-10 bg-white px-3 py-3.5 font-semibold text-slate-700 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)] sm:px-4">
                  Deadline &amp; Countdown
                </td>
                {compared.map(({ scholarship, priority }) => (
                  <td key={scholarship.slug} className="px-4 py-3.5 text-xs">
                    <div className="font-bold text-slate-900">
                      {scholarship.deadlineLabel}
                    </div>
                    <div className="mt-1 font-semibold text-indigo-700">
                      {priority.deadlineBadgeText}
                    </div>
                  </td>
                ))}
              </tr>

              <tr>
                <td className="sticky left-0 z-10 bg-white px-3 py-3.5 font-semibold text-slate-700 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)] sm:px-4">
                  Required Documents
                </td>
                {compared.map(({ scholarship }) => (
                  <td key={scholarship.slug} className="px-4 py-3.5 text-xs">
                    <div className="mb-1 font-semibold text-slate-900">
                      {scholarship.requiredDocuments.length} core documents
                    </div>
                    <ul className="space-y-1 text-slate-600">
                      {scholarship.requiredDocuments.slice(0, 4).map((d) => (
                        <li key={d.id}>• {d.title}</li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>

              <tr>
                <td className="sticky left-0 z-10 bg-white px-3 py-3.5 font-semibold text-slate-700 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)] sm:px-4">
                  Official Contacts
                </td>
                {compared.map(({ scholarship }) => (
                  <td key={scholarship.slug} className="px-4 py-3.5 text-xs">
                    <div className="font-medium text-slate-700">
                      {scholarship.officialContacts.admissions_email}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <a
                        href={scholarship.officialContacts.official_portal}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        Portal
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <Link
                        href={`/scholarships/${scholarship.slug}`}
                        className="font-semibold text-slate-800 hover:text-indigo-600"
                      >
                        Full Roadmap →
                      </Link>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
