"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpDown,
  Award,
  Briefcase,
  Building2,
  ExternalLink,
  Globe,
  GraduationCap,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import type { CollegeAdvisorVerdict } from "@/app/api/ai/college-chances/route";
import { UniversityDetailModal } from "@/components/UniversityDetailModal";
import { formatINR } from "@/lib/format";
import { hasAnyExamTaken } from "@/lib/exam-matcher";
import { DEFAULT_SAMPLE_PROFILE, loadLocalExamScores } from "@/lib/storage";
import { matchUniversities } from "@/lib/university-matcher";
import type {
  Scholarship,
  StudentProfile,
  University,
  UniversityChanceCategory,
  UniversityMatchResult,
} from "@/lib/types";

type ChanceFilter = "ALL" | UniversityChanceCategory;
type SortOption = "CHANCES" | "QS_RANK" | "AVG_PACKAGE";

interface UniversitiesClientProps {
  userId: string;
  initialProfile: StudentProfile | null;
  universities: University[];
  scholarships: Scholarship[];
}

export function UniversitiesClient({
  userId,
  initialProfile,
  universities,
  scholarships,
}: UniversitiesClientProps) {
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

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState("");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [chanceFilter, setChanceFilter] = useState<ChanceFilter>("ALL");
  const [lowTuitionOnly, setLowTuitionOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("CHANCES");

  // Modal & AI Advisor state
  const [activeModalMatch, setActiveModalMatch] =
    useState<UniversityMatchResult | null>(null);
  const [verdict, setVerdict] = useState<CollegeAdvisorVerdict | null>(null);
  const [verdictSource, setVerdictSource] = useState<string | null>(null);
  const [loadingVerdict, setLoadingVerdict] = useState(false);
  const [verdictError, setVerdictError] = useState<string | null>(null);

  const scholarshipMap = useMemo(() => {
    const map: Record<string, Scholarship> = {};
    for (const s of scholarships) {
      map[s.slug || s.id] = s;
    }
    return map;
  }, [scholarships]);

  const evaluated = useMemo(
    () => matchUniversities(profile, universities),
    [profile, universities]
  );

  const countries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of universities) {
      counts.set(u.country, (counts.get(u.country) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );
  }, [universities]);

  const stats = useMemo(() => {
    return {
      safe: evaluated.filter((e) => e.category === "SAFE").length,
      target: evaluated.filter((e) => e.category === "TARGET").length,
      dream: evaluated.filter((e) => e.category === "DREAM").length,
      lowTuition: evaluated.filter((e) => e.university.is_low_tuition).length,
    };
  }, [evaluated]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = evaluated.filter((item) => {
      const u = item.university;
      if (countryFilter !== "ALL" && u.country !== countryFilter) return false;
      if (chanceFilter !== "ALL" && item.category !== chanceFilter) return false;
      if (lowTuitionOnly && !u.is_low_tuition) return false;
      if (q) {
        const hay = `${u.name} ${u.city} ${u.country} ${u.top_recruiters.join(
          " "
        )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "QS_RANK") {
        return a.university.qs_rank_num - b.university.qs_rank_num;
      }
      if (sortBy === "AVG_PACKAGE") {
        return (
          b.university.avg_package_inr_lakhs - a.university.avg_package_inr_lakhs
        );
      }
      return b.admissionChance - a.admissionChance;
    });
  }, [evaluated, countryFilter, chanceFilter, lowTuitionOnly, searchQuery, sortBy]);

  const handleRunAiAdvisor = async () => {
    setVerdictError(null);
    setLoadingVerdict(true);
    try {
      const res = await fetch("/api/ai/college-chances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, universities }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        source?: string;
        verdict?: CollegeAdvisorVerdict;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.verdict) {
        setVerdictError(data.error ?? "Failed to generate AI shortlist.");
        return;
      }
      setVerdict(data.verdict);
      setVerdictSource(data.source ?? null);
    } catch (err) {
      setVerdictError(
        err instanceof Error ? err.message : "Network error generating shortlist."
      );
    } finally {
      setLoadingVerdict(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Which Colleges Can I Get? — Global Matcher &amp; ROI
            </h1>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
              {profile.targetLevel} · {profile.academicPercentage}% ·{" "}
              {formatINR(profile.annualFamilyIncomeINR)}/yr
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-600 sm:text-sm">
            Admission chances %, QS World rankings, starting packages (INR),
            top recruiters, and linked full-funding scholarships across{" "}
            {universities.length} global universities.
          </p>
          {usingFallbackProfile && (
            <Link
              href="/?edit=1"
              className="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Using sample UG profile · Complete your profile →
            </Link>
          )}
        </div>

        <button
          type="button"
          disabled={loadingVerdict}
          onClick={handleRunAiAdvisor}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-60 sm:text-sm"
        >
          {loadingVerdict ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Building Shortlist...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              AI College &amp; ROI Advisor
            </>
          )}
        </button>
      </section>

      {verdictError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{verdictError}</span>
        </div>
      )}

      {/* AI College & ROI Shortlist Panel (3 Safe, 3 Target, 2 Dream) */}
      {verdict && (
        <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-slate-50 p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                AI Realistic Shortlist (3 Safe · 3 Target · 2 Dream)
              </h2>
              {verdictSource && (
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold text-indigo-800">
                  {verdictSource}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setVerdict(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
            {verdict.roiSummary}
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {[
              {
                title: "🟢 3 Safe Picks",
                items: verdict.safe,
                ring: "border-emerald-200 bg-emerald-50/40",
                badge: "bg-emerald-100 text-emerald-800",
              },
              {
                title: "🟡 3 Target Picks",
                items: verdict.target,
                ring: "border-amber-200 bg-amber-50/40",
                badge: "bg-amber-100 text-amber-800",
              },
              {
                title: "🔴 2 Dream / Reach Picks",
                items: verdict.dream,
                ring: "border-rose-200 bg-rose-50/40",
                badge: "bg-rose-100 text-rose-800",
              },
            ].map((bucket) => (
              <div
                key={bucket.title}
                className={`rounded-xl border p-3.5 ${bucket.ring}`}
              >
                <div className="mb-2.5 text-xs font-bold text-slate-900">
                  {bucket.title}
                </div>
                <div className="space-y-2.5">
                  {bucket.items.map((pick) => (
                    <div
                      key={pick.slug}
                      className="rounded-lg border border-white/80 bg-white p-2.5 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-bold text-slate-900">
                          {pick.name}
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${bucket.badge}`}
                        >
                          {pick.admissionChance}%
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {pick.country} · {pick.qs_world_ranking} ·{" "}
                        {pick.avg_starting_package}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600">
                        {pick.reason}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950">
            <strong>Next Step: </strong>
            {verdict.immediateAction}
          </div>
        </section>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            🟢 Safe Matches (70%+)
          </div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700">
            {stats.safe}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            🟡 Target Matches (40–69%)
          </div>
          <div className="mt-1.5 text-2xl font-bold text-amber-700">
            {stats.target}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            🔴 Dream / Reach (&lt;40%)
          </div>
          <div className="mt-1.5 text-2xl font-bold text-rose-700">
            {stats.dream}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            Low-Tuition / Free Public
          </div>
          <div className="mt-1.5 text-2xl font-bold text-indigo-700">
            {stats.lowTuition}
          </div>
        </div>
      </section>

      {/* Filter & Sort Bar */}
      <section className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_200px_215px]">
          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search university, city, country, or recruiter (e.g., TUM, Google, ASML)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-8 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Country Filter */}
          <div className="relative">
            <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              aria-label="Filter by country"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-3 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500 focus:bg-white sm:text-sm"
            >
              <option value="ALL">All Countries ({countries.length})</option>
              {countries.map(([country, count]) => (
                <option key={country} value={country}>
                  {country} ({count})
                </option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div className="relative">
            <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-600" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort universities"
              className="w-full rounded-xl border border-indigo-200 bg-indigo-50/50 py-2.5 pl-9 pr-3 text-xs font-semibold text-indigo-900 outline-none focus:border-indigo-500 focus:bg-white sm:text-sm"
            >
              <option value="CHANCES">Sort: Admission Chances</option>
              <option value="QS_RANK">Sort: QS World Ranking</option>
              <option value="AVG_PACKAGE">Sort: Avg Graduate Package</option>
            </select>
          </div>
        </div>

        {/* Chance Category Tabs & Low-Tuition Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {(
                [
                  { key: "ALL", label: `All (${evaluated.length})` },
                  { key: "SAFE", label: `🟢 Safe (${stats.safe})` },
                  { key: "TARGET", label: `🟡 Target (${stats.target})` },
                  { key: "DREAM", label: `🔴 Dream (${stats.dream})` },
                ] as { key: ChanceFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setChanceFilter(tab.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    chanceFilter === tab.key
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setLowTuitionOnly((p) => !p)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                lowTuitionOnly
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Wallet className="h-3.5 w-3.5" />
              Low Tuition / Free Public
            </button>
          </div>

          <span className="text-xs font-medium text-slate-600">
            Showing <strong className="text-slate-900">{filteredAndSorted.length}</strong>{" "}
            universities
          </span>
        </div>
      </section>

      {/* University Cards Grid */}
      {filteredAndSorted.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No universities match your current filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setCountryFilter("ALL");
              setChanceFilter("ALL");
              setLowTuitionOnly(false);
            }}
            className="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {filteredAndSorted.map((match) => {
            const { university: u, admissionChance, category, categoryLabel, examStatusText } =
              match;
            const barColor =
              category === "SAFE"
                ? "bg-emerald-500"
                : category === "TARGET"
                ? "bg-amber-500"
                : "bg-rose-500";

            return (
              <article
                key={u.slug}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md sm:p-6"
              >
                <div>
                  {/* Top Badges: QS Rank + Chance Category */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                        {u.qs_world_ranking}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {u.subject_ranking}
                      </span>
                      {u.is_low_tuition && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                          Low/Free Tuition
                        </span>
                      )}
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${
                        category === "SAFE"
                          ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                          : category === "TARGET"
                          ? "bg-amber-50 text-amber-800 ring-amber-200"
                          : "bg-rose-50 text-rose-800 ring-rose-200"
                      }`}
                    >
                      {categoryLabel}
                    </span>
                  </div>

                  {/* University Title & Location */}
                  <h2 className="mt-3 text-lg font-bold tracking-tight text-slate-900">
                    {u.name}
                  </h2>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {u.city}, {u.country}
                    </span>
                    <span>·</span>
                    <span>{u.degree_levels.join("/")}</span>
                    <span>·</span>
                    <span>Acceptance: {u.acceptance_rate}</span>
                  </div>

                  {/* Admission Chance % Meter */}
                  <div className="mt-3.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        Estimated Admission Chance
                      </span>
                      <span className="font-bold text-slate-900">
                        {admissionChance}% ·{" "}
                        <span className="font-medium text-slate-500">
                          {examStatusText}
                        </span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${admissionChance}%` }}
                      />
                    </div>
                  </div>

                  {/* ROI, Package, Placement, Tuition */}
                  <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                      <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                        Avg Graduate Package
                      </div>
                      <div className="mt-1 text-xs font-bold text-slate-900">
                        {u.avg_starting_package}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                      <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <Briefcase className="h-3.5 w-3.5 text-sky-600" />
                        Placement Rate
                      </div>
                      <div className="mt-1 text-xs font-bold text-slate-900">
                        {u.placement_rate}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                      <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <GraduationCap className="h-3.5 w-3.5 text-indigo-600" />
                        Tuition Fee
                      </div>
                      <div className="mt-1 text-xs font-bold text-slate-900">
                        {u.tuition_fee_range}
                      </div>
                    </div>
                  </div>

                  {/* Top Recruiters */}
                  <div className="mt-3.5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      <Building2 className="h-3.5 w-3.5" />
                      Top Recruiters
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {u.top_recruiters.map((recruiter) => (
                        <span
                          key={recruiter}
                          className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {recruiter}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Linked Scholarships */}
                  {u.linked_scholarships.length > 0 && (
                    <div className="mt-3.5">
                      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                        <Award className="h-3.5 w-3.5 text-indigo-600" />
                        Linked Scholarships
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {u.linked_scholarships.map((slug) => {
                          const sch = scholarshipMap[slug];
                          return (
                            <Link
                              key={slug}
                              href={`/scholarships/${slug}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100"
                            >
                              {sch ? sch.shortName : slug} →
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                  <a
                    href={u.official_website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600"
                  >
                    Official Site
                    <ExternalLink className="h-3 w-3" />
                  </a>

                  <button
                    type="button"
                    onClick={() => setActiveModalMatch(match)}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600"
                  >
                    Details &amp; ROI →
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Detail Modal */}
      <UniversityDetailModal
        match={activeModalMatch}
        scholarshipMap={scholarshipMap}
        onClose={() => setActiveModalMatch(null)}
      />
    </div>
  );
}
