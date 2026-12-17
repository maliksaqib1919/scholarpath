"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Edit3,
  Globe,
  IndianRupee,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import { ScholarshipCard } from "@/components/ScholarshipCard";
import { formatINR } from "@/lib/format";
import { matchScholarships } from "@/lib/matching-engine";
import { DEFAULT_SAMPLE_PROFILE } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import {
  removeShortlist,
  saveShortlist,
  upsertStudentProfile,
} from "@/lib/supabase/db";
import {
  DegreeLevel,
  MatchResult,
  Scholarship,
  ScholarshipType,
  StudentProfile,
} from "@/lib/types";

type LevelFilter = "ALL" | DegreeLevel;
type TypeFilter = "ALL" | ScholarshipType;

const PAGE_SIZE = 12;

interface DashboardClientProps {
  userId: string;
  initialProfile: StudentProfile | null;
  scholarships: Scholarship[];
  scholarshipsError: string | null;
  initialShortlists: Record<string, Record<string, boolean>>;
}

export function DashboardClient({
  userId,
  initialProfile,
  scholarships,
  scholarshipsError,
  initialShortlists,
}: DashboardClientProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<StudentProfile | null>(initialProfile);
  const [shortlists, setShortlists] =
    useState<Record<string, Record<string, boolean>>>(initialShortlists);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Scalable filtering & pagination state
  const [searchQuery, setSearchQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState<LevelFilter>(
    initialProfile?.targetLevel ?? "ALL"
  );
  const [countryFilter, setCountryFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const handleLoadSample = async () => {
    setActionError(null);
    setLoadingSample(true);
    try {
      const supabase = createClient();
      const { error } = await upsertStudentProfile(
        supabase,
        userId,
        DEFAULT_SAMPLE_PROFILE
      );
      if (error) {
        setActionError(`Could not save sample profile: ${error}`);
        return;
      }
      setProfile(DEFAULT_SAMPLE_PROFILE);
      setLevelFilter(DEFAULT_SAMPLE_PROFILE.targetLevel);
      router.refresh();
    } finally {
      setLoadingSample(false);
    }
  };

  const handleSeedScholarships = async () => {
    setActionError(null);
    setSeeding(true);
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setActionError(data.error ?? "Failed to seed scholarships table.");
        return;
      }
      router.refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to call /api/seed."
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleShortlist = async (result: MatchResult) => {
    const scholarshipId = result.scholarship.id;
    setActionError(null);
    setSavingId(scholarshipId);
    const supabase = createClient();
    const isAlreadyShortlisted = scholarshipId in shortlists;

    try {
      if (isAlreadyShortlisted) {
        const previous = shortlists;
        const next = { ...shortlists };
        delete next[scholarshipId];
        setShortlists(next);

        const { error } = await removeShortlist(
          supabase,
          userId,
          scholarshipId
        );
        if (error) {
          setShortlists(previous);
          setActionError(`Could not remove shortlist: ${error}`);
        }
      } else {
        const previous = shortlists;
        const next = { ...shortlists, [scholarshipId]: {} };
        setShortlists(next);

        const { error } = await saveShortlist(
          supabase,
          userId,
          scholarshipId,
          {},
          {
            calculatedScore: result.chancesScore,
            chancesLabel: result.chancesTier,
          }
        );
        if (error) {
          setShortlists(previous);
          setActionError(`Could not save shortlist: ${error}`);
        }
      }
    } finally {
      setSavingId(null);
    }
  };

  // Run 2-layer matching engine across all database scholarships
  const allResults = useMemo(() => {
    if (!profile) return [];
    return matchScholarships(profile, scholarships);
  }, [profile, scholarships]);

  // Dynamically populate available countries from DB
  const availableCountries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of scholarships) {
      counts.set(s.country, (counts.get(s.country) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([country, count]) => ({ country, count }));
  }, [scholarships]);

  // Apply search, level, country, scholarship_type, eligible, and saved filters
  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return allResults.filter((res) => {
      const s = res.scholarship;

      if (levelFilter !== "ALL" && !s.degreeLevels.includes(levelFilter)) {
        return false;
      }
      if (countryFilter !== "ALL" && s.country !== countryFilter) {
        return false;
      }
      if (typeFilter !== "ALL" && s.scholarshipType !== typeFilter) {
        return false;
      }
      if (eligibleOnly && !res.eligible) {
        return false;
      }
      if (savedOnly && !(s.id in shortlists)) {
        return false;
      }
      if (q) {
        const hay = `${s.name} ${s.country} ${s.universityOrBody}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allResults,
    levelFilter,
    countryFilter,
    typeFilter,
    eligibleOnly,
    savedOnly,
    searchQuery,
    shortlists,
  ]);

  const totalMatches = filteredResults.length;
  const totalPages = Math.max(1, Math.ceil(totalMatches / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedResults = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredResults.slice(start, start + PAGE_SIZE);
  }, [filteredResults, safePage]);

  const stats = useMemo(() => {
    const eligibleList = allResults.filter((r) => r.eligible);
    const topScore = allResults.reduce(
      (max, r) => (r.chancesScore > max ? r.chancesScore : max),
      0
    );
    const lowestBuffer =
      eligibleList.length > 0
        ? Math.min(...eligibleList.map((r) => r.scholarship.upfrontBufferINR))
        : allResults.length > 0
        ? Math.min(...allResults.map((r) => r.scholarship.upfrontBufferINR))
        : 0;
    const blockersCount = profile && !profile.hasPassport ? 1 : 0;

    return {
      eligibleCount: eligibleList.length,
      totalCount: allResults.length,
      shortlistedCount: Object.keys(shortlists).length,
      topScore,
      lowestBuffer,
      blockersCount,
    };
  }, [allResults, profile, shortlists]);

  const levelCounts = useMemo(() => {
    const counts: Record<LevelFilter, number> = {
      ALL: allResults.length,
      UG: 0,
      PG: 0,
      PhD: 0,
    };
    for (const r of allResults) {
      for (const lvl of r.scholarship.degreeLevels) {
        counts[lvl] = (counts[lvl] ?? 0) + 1;
      }
    }
    return counts;
  }, [allResults]);

  const resetFilters = () => {
    setSearchQuery("");
    setLevelFilter("ALL");
    setCountryFilter("ALL");
    setTypeFilter("ALL");
    setEligibleOnly(false);
    setSavedOnly(false);
    setCurrentPage(1);
  };

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    levelFilter !== (profile?.targetLevel ?? "ALL") ||
    countryFilter !== "ALL" ||
    typeFilter !== "ALL" ||
    eligibleOnly ||
    savedOnly;

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <UserPlus className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900">
          No Student Profile Found Yet
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Complete the 3-step onboarding form so our 2-layer matching engine can
          evaluate your eligibility, chances score, and upfront INR buffer.
        </p>
        {actionError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {actionError}
          </div>
        )}
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/?edit=1"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            Start Onboarding Form
          </Link>
          <button
            type="button"
            disabled={loadingSample}
            onClick={handleLoadSample}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {loadingSample ? (
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            ) : (
              <Sparkles className="h-4 w-4 text-indigo-600" />
            )}
            Load Sample UG Profile
          </button>
        </div>
      </div>
    );
  }

  const showingStart = totalMatches === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const showingEnd = Math.min(safePage * PAGE_SIZE, totalMatches);

  return (
    <div className="space-y-6">
      {/* Top Profile Summary Header */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Eligibility & Chances Dashboard
            </h1>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
              {profile.targetLevel} · {profile.targetField} ·{" "}
              {profile.targetIntake}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 sm:text-sm">
            <span>
              Academics:{" "}
              <strong className="text-slate-900">
                {profile.academicPercentage}%
              </strong>
            </span>
            <span>
              Family Income:{" "}
              <strong className="text-slate-900">
                {formatINR(profile.annualFamilyIncomeINR)}/yr
              </strong>
            </span>
            <span>
              Exam Readiness:{" "}
              <strong className="text-slate-900">{profile.examReadiness}</strong>
            </span>
            <span>
              Passport:{" "}
              <strong
                className={
                  profile.hasPassport ? "text-emerald-700" : "text-amber-700"
                }
              >
                {profile.hasPassport ? "Valid" : "Missing"}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {scholarships.length > 0 && scholarships.length < 50 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedScholarships}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-60"
            >
              {seeding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Sync 50+ Global Scholarships
            </button>
          )}
          <Link
            href="/?edit=1"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700 sm:text-sm"
          >
            <Edit3 className="h-4 w-4" />
            Edit Profile
          </Link>
        </div>
      </section>

      {/* Action / Fetch Error Alert */}
      {(actionError || scholarshipsError) && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{actionError ?? scholarshipsError}</span>
        </div>
      )}

      {/* KPI Summary Row */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Eligible Scholarships
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {stats.eligibleCount}{" "}
            <span className="text-sm font-medium text-slate-400">
              / {stats.totalCount}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Award className="h-4 w-4 text-indigo-600" />
            Best Chances Score
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {stats.topScore}
            <span className="text-sm font-medium text-slate-400">/100</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Wallet className="h-4 w-4 text-sky-600" />
            Lowest Upfront Buffer
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {formatINR(stats.lowestBuffer)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <AlertTriangle
              className={`h-4 w-4 ${
                stats.blockersCount > 0 ? "text-amber-600" : "text-emerald-600"
              }`}
            />
            Urgent Blockers
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {stats.blockersCount}
          </div>
        </div>
      </section>

      {/* Global Urgent Blocker Banner if Missing Passport */}
      {!profile.hasPassport && (
        <section className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-amber-950">
                Urgent Blocker Detected: Missing Indian Passport
              </h2>
              <p className="mt-0.5 text-xs text-amber-900">
                Global portals (Stipendium Hungaricum, CEnT-S, MEXT, UK/US
                applications) require a valid passport number. Apply via{" "}
                <strong>Passport Seva (Tatkaal)</strong> immediately.
              </p>
            </div>
          </div>
          <Link
            href="/?edit=1"
            className="shrink-0 rounded-xl bg-amber-900 px-3.5 py-2 text-center text-xs font-semibold text-white transition hover:bg-amber-800"
          >
            Update Passport Status
          </Link>
        </section>
      )}

      {/* Empty Scholarships Table Prompt */}
      {scholarships.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Database className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900">
            Scholarships Table is Empty
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Seed your Supabase <code>scholarships</code> table with 50+ global
            UG, PG, and PhD scholarships using <code>/api/seed</code>.
          </p>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedScholarships}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            {seeding ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Seeding Scholarships...
              </>
            ) : (
              <>
                <Database className="h-4 w-4" />
                Seed Scholarships Now
              </>
            )}
          </button>
        </div>
      ) : (
        <>
          {/* Scalable Search & Multi-Facet Filter Bar */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            {/* Row 1: Search Bar + Country Dropdown + Type Filter */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_210px]">
              {/* Real-time Search */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search by scholarship name, country, or university (e.g., DAAD, Italy, Oxford)..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setCurrentPage(1);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Dynamic Country Dropdown */}
              <div className="relative">
                <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <select
                  value={countryFilter}
                  onChange={(e) => {
                    setCountryFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Filter by country"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3 text-sm font-medium text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
                >
                  <option value="ALL">
                    All Countries ({availableCountries.length})
                  </option>
                  {availableCountries.map(({ country, count }) => (
                    <option key={country} value={country}>
                      {country} ({count})
                    </option>
                  ))}
                </select>
              </div>

              {/* Scholarship Type Filter */}
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value as TypeFilter);
                  setCurrentPage(1);
                }}
                aria-label="Filter by scholarship type"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
              >
                <option value="ALL">All Funding Types</option>
                <option value="NEED_BASED">NEED_BASED</option>
                <option value="MERIT_BASED">MERIT_BASED</option>
                <option value="HYBRID">HYBRID</option>
              </select>
            </div>

            {/* Row 2: Degree Level Tabs + Quick Toggles + Matching Counter */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
              <div className="flex flex-wrap items-center gap-2">
                {/* Degree Level Tabs */}
                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  {(["ALL", "UG", "PG", "PhD"] as LevelFilter[]).map((lvl) => {
                    const active = levelFilter === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          setLevelFilter(lvl);
                          setCurrentPage(1);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "bg-white text-indigo-700 shadow-sm"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {lvl === "ALL" ? "All Levels" : lvl}{" "}
                        <span className="text-[11px] opacity-70">
                          ({levelCounts[lvl]})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Eligible Only Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setEligibleOnly((prev) => !prev);
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    eligibleOnly
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Eligible Only
                </button>

                {/* Saved Shortlists Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setSavedOnly((prev) => !prev);
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    savedOnly
                      ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  Saved ({stats.shortlistedCount})
                </button>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Reset filters
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
                <span>
                  Showing{" "}
                  <strong className="text-slate-900">
                    {totalMatches === 0
                      ? "0"
                      : `${showingStart}–${showingEnd}`}
                  </strong>{" "}
                  of <strong className="text-slate-900">{totalMatches}</strong>{" "}
                  matching scholarships
                </span>
                <span className="hidden items-center gap-1 text-slate-400 sm:inline-flex">
                  <IndianRupee className="h-3 w-3" />
                  INR Buffers
                </span>
              </div>
            </div>
          </section>

          {/* Scholarship Cards Grid */}
          {paginatedResults.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No scholarships match your current search & filter combination.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try switching Degree Level to &quot;All Levels&quot; or clearing
                the country/type filter.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Show All {allResults.length} Scholarships
              </button>
            </div>
          ) : (
            <>
              <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {paginatedResults.map((result) => (
                  <ScholarshipCard
                    key={result.scholarship.id}
                    result={result}
                    shortlisted={result.scholarship.id in shortlists}
                    shortlistSaving={savingId === result.scholarship.id}
                    onToggleShortlist={handleToggleShortlist}
                  />
                ))}
              </section>

              {/* Pagination Controls (12 per page) */}
              {totalPages > 1 && (
                <nav
                  aria-label="Scholarship pagination"
                  className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm sm:flex-row"
                >
                  <div className="text-xs text-slate-600">
                    Page <strong className="text-slate-900">{safePage}</strong>{" "}
                    of <strong className="text-slate-900">{totalPages}</strong>{" "}
                    · {totalMatches} total matching scholarships
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setCurrentPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                      (pageNum) => (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => {
                            setCurrentPage(pageNum);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className={`hidden h-8 w-8 items-center justify-center rounded-xl text-xs font-semibold transition sm:inline-flex ${
                            pageNum === safePage
                              ? "bg-indigo-600 text-white shadow-sm"
                              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {pageNum}
                        </button>
                      )
                    )}

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setCurrentPage((p) => Math.min(totalPages, p + 1));
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
