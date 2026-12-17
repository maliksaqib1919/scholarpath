"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  Award,
  Bookmark,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Database,
  Edit3,
  GitCompare,
  Globe,
  IndianRupee,
  Loader2,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import { ExamScoresEditor } from "@/components/ExamScoresEditor";
import { ScholarshipCard } from "@/components/ScholarshipCard";
import { EXAM_DEFINITIONS, hasAnyExamTaken } from "@/lib/exam-matcher";
import { formatINR } from "@/lib/format";
import { evaluateScholarship } from "@/lib/matching-engine";
import { computeAiPriority } from "@/lib/priority-engine";
import {
  DEFAULT_SAMPLE_PROFILE,
  loadLocalExamScores,
  saveLocalExamScores,
} from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import {
  removeShortlist,
  saveShortlist,
  upsertStudentProfile,
} from "@/lib/supabase/db";
import type {
  AiPriorityInfo,
  ApplicationStatus,
  DegreeLevel,
  MatchResult,
  Scholarship,
  ScholarshipType,
  StudentProfile,
  UserShortlistEntry,
} from "@/lib/types";

type LevelFilter = "ALL" | DegreeLevel;
type TypeFilter = "ALL" | ScholarshipType;
type SortMode =
  | "AI_PRIORITY"
  | "CHANCES_DESC"
  | "LOWEST_BUFFER"
  | "EARLIEST_DEADLINE";

const PAGE_SIZE = 12;
const COMPARE_STORAGE_KEY = "scholarpath_compare_slugs_v1";

interface EvaluatedItem {
  result: MatchResult;
  priority: AiPriorityInfo;
}

interface DashboardClientProps {
  userId: string;
  initialProfile: StudentProfile | null;
  scholarships: Scholarship[];
  scholarshipsError: string | null;
  initialShortlists: Record<string, UserShortlistEntry>;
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
    useState<Record<string, UserShortlistEntry>>(initialShortlists);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Filters, sorting, pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState<LevelFilter>(
    initialProfile?.targetLevel ?? "ALL"
  );
  const [countryFilter, setCountryFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [sortMode, setSortMode] = useState<SortMode>("AI_PRIORITY");
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [examEligibleOnly, setExamEligibleOnly] = useState(false);
  const [noExamOrWaiverOnly, setNoExamOrWaiverOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // My Exam Scores drawer/bar
  const [examDrawerOpen, setExamDrawerOpen] = useState(false);
  const [savingScores, setSavingScores] = useState(false);
  const [scoresSavedMsg, setScoresSavedMsg] = useState<string | null>(null);

  // Compare selection (2 to 4 scholarships)
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(COMPARE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) {
          setCompareSlugs(parsed.slice(0, 4));
        }
      }
    } catch {
      // Ignore storage error
    }

    // Hydrate local exam scores if DB didn't return exam_scores yet
    if (initialProfile && !hasAnyExamTaken(initialProfile.examScores)) {
      const localScores = loadLocalExamScores(userId);
      if (hasAnyExamTaken(localScores)) {
        setProfile((prev) =>
          prev ? { ...prev, examScores: localScores } : prev
        );
      }
    }
  }, [initialProfile, userId]);

  const persistCompare = (next: string[]) => {
    setCompareSlugs(next);
    try {
      window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleToggleCompare = (slug: string) => {
    if (compareSlugs.includes(slug)) {
      persistCompare(compareSlugs.filter((s) => s !== slug));
    } else if (compareSlugs.length < 4) {
      persistCompare([...compareSlugs, slug]);
    }
  };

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
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        warning?: string;
      };
      if (!res.ok || !data.ok) {
        setActionError(data.error ?? "Failed to seed scholarships table.");
        return;
      }
      if (data.warning) {
        setActionError(data.warning);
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

  const handleStatusChange = async (
    result: MatchResult,
    nextStatus: ApplicationStatus
  ) => {
    const scholarshipId = result.scholarship.id;
    setActionError(null);
    setSavingId(scholarshipId);
    const supabase = createClient();
    const existingEntry = shortlists[scholarshipId];
    const currentSteps = existingEntry?.completedSteps ?? {};
    const hasCheckedSteps = Object.values(currentSteps).some(Boolean);

    try {
      if (nextStatus === "Not Started" && !hasCheckedSteps) {
        const previous = shortlists;
        const next = { ...shortlists };
        delete next[scholarshipId];
        setShortlists(next);

        if (existingEntry) {
          const { error } = await removeShortlist(
            supabase,
            userId,
            scholarshipId
          );
          if (error) {
            setShortlists(previous);
            setActionError(`Could not update status: ${error}`);
          }
        }
      } else {
        const previous = shortlists;
        const next: Record<string, UserShortlistEntry> = {
          ...shortlists,
          [scholarshipId]: {
            status: nextStatus,
            completedSteps: currentSteps,
            aiRoadmap: existingEntry?.aiRoadmap ?? null,
          },
        };
        setShortlists(next);

        const { error } = await saveShortlist(
          supabase,
          userId,
          scholarshipId,
          currentSteps,
          {
            calculatedScore: result.chancesScore,
            chancesLabel: result.chancesTier,
            status: nextStatus,
          }
        );
        if (error) {
          setShortlists(previous);
          setActionError(`Could not update status: ${error}`);
        }
      }
    } finally {
      setSavingId(null);
    }
  };

  // Evaluate matching engine + AI priority for all scholarships
  const allEvaluated = useMemo<EvaluatedItem[]>(() => {
    if (!profile) return [];
    const now = new Date();
    return scholarships.map((s) => {
      const result = evaluateScholarship(profile, s);
      const priority = computeAiPriority(result, profile, now);
      return { result, priority };
    });
  }, [profile, scholarships]);

  const availableCountries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of scholarships) {
      counts.set(s.country, (counts.get(s.country) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([country, count]) => ({ country, count }));
  }, [scholarships]);

  // Filter & sort
  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = allEvaluated.filter(({ result }) => {
      const s = result.scholarship;
      if (levelFilter !== "ALL" && !s.degreeLevels.includes(levelFilter)) {
        return false;
      }
      if (countryFilter !== "ALL" && s.country !== countryFilter) {
        return false;
      }
      if (typeFilter !== "ALL" && s.scholarshipType !== typeFilter) {
        return false;
      }
      if (eligibleOnly && !result.eligible) {
        return false;
      }
      if (examEligibleOnly && !result.examMatch.meetsAllExamRequirements) {
        return false;
      }
      if (noExamOrWaiverOnly && !result.examMatch.noExamOrWaiver) {
        return false;
      }
      if (savedOnly) {
        const entry = shortlists[s.id];
        if (!entry || entry.status === "Not Started") return false;
      }
      if (q) {
        const hay = `${s.name} ${s.country} ${s.universityOrBody}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === "AI_PRIORITY") {
        if (a.result.eligible !== b.result.eligible) {
          return a.result.eligible ? -1 : 1;
        }
        return b.priority.priorityScore - a.priority.priorityScore;
      }
      if (sortMode === "CHANCES_DESC") {
        if (a.result.eligible !== b.result.eligible) {
          return a.result.eligible ? -1 : 1;
        }
        return b.result.chancesScore - a.result.chancesScore;
      }
      if (sortMode === "LOWEST_BUFFER") {
        return (
          a.result.scholarship.upfrontBufferINR -
          b.result.scholarship.upfrontBufferINR
        );
      }
      // EARLIEST_DEADLINE
      const da = a.priority.daysLeft ?? 9999;
      const db = b.priority.daysLeft ?? 9999;
      return da - db;
    });
  }, [
    allEvaluated,
    levelFilter,
    countryFilter,
    typeFilter,
    eligibleOnly,
    savedOnly,
    searchQuery,
    shortlists,
    sortMode,
  ]);

  const totalMatches = filteredAndSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalMatches / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedResults = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAndSorted.slice(start, start + PAGE_SIZE);
  }, [filteredAndSorted, safePage]);

  const stats = useMemo(() => {
    const eligibleList = allEvaluated.filter((r) => r.result.eligible);
    const mustApplyCount = allEvaluated.filter(
      (r) => r.priority.priorityTier === "MUST_APPLY"
    ).length;
    const topScore = allEvaluated.reduce(
      (max, r) =>
        r.result.chancesScore > max ? r.result.chancesScore : max,
      0
    );
    const lowestBuffer =
      eligibleList.length > 0
        ? Math.min(
            ...eligibleList.map((r) => r.result.scholarship.upfrontBufferINR)
          )
        : allEvaluated.length > 0
        ? Math.min(
            ...allEvaluated.map((r) => r.result.scholarship.upfrontBufferINR)
          )
        : 0;
    const trackedCount = Object.values(shortlists).filter(
      (e) => e.status !== "Not Started"
    ).length;

    return {
      eligibleCount: eligibleList.length,
      totalCount: allEvaluated.length,
      mustApplyCount,
      trackedCount,
      topScore,
      lowestBuffer,
    };
  }, [allEvaluated, shortlists]);

  const levelCounts = useMemo(() => {
    const counts: Record<LevelFilter, number> = {
      ALL: allEvaluated.length,
      UG: 0,
      PG: 0,
      PhD: 0,
    };
    for (const item of allEvaluated) {
      for (const lvl of item.result.scholarship.degreeLevels) {
        counts[lvl] = (counts[lvl] ?? 0) + 1;
      }
    }
    return counts;
  }, [allEvaluated]);

  const comparedItems = useMemo(() => {
    return compareSlugs
      .map((slug) =>
        scholarships.find((s) => s.slug === slug || s.id === slug)
      )
      .filter((s): s is Scholarship => Boolean(s));
  }, [compareSlugs, scholarships]);

  const resetFilters = () => {
    setSearchQuery("");
    setLevelFilter("ALL");
    setCountryFilter("ALL");
    setTypeFilter("ALL");
    setEligibleOnly(false);
    setExamEligibleOnly(false);
    setNoExamOrWaiverOnly(false);
    setSavedOnly(false);
    setCurrentPage(1);
  };

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    levelFilter !== (profile?.targetLevel ?? "ALL") ||
    countryFilter !== "ALL" ||
    typeFilter !== "ALL" ||
    eligibleOnly ||
    examEligibleOnly ||
    noExamOrWaiverOnly ||
    savedOnly;

  const handleExamScoresChange = (nextScores: StudentProfile["examScores"]) => {
    if (!profile) return;
    setScoresSavedMsg(null);
    const anyTaken = hasAnyExamTaken(nextScores);
    const updated: StudentProfile = {
      ...profile,
      examScores: nextScores,
      examReadiness: anyTaken ? "Completed" : profile.examReadiness,
    };
    setProfile(updated);
    saveLocalExamScores(userId, nextScores);
  };

  const handleSaveExamScores = async () => {
    if (!profile) return;
    setActionError(null);
    setScoresSavedMsg(null);
    setSavingScores(true);
    try {
      saveLocalExamScores(userId, profile.examScores);
      const supabase = createClient();
      const { error } = await upsertStudentProfile(supabase, userId, profile);
      if (error) {
        setActionError(`Could not save exam scores: ${error}`);
        return;
      }
      setScoresSavedMsg("Exam scores saved & chances updated.");
    } finally {
      setSavingScores(false);
    }
  };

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
          evaluate your eligibility, AI priority, and upfront INR buffer.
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
    <div className="space-y-6 pb-36 sm:pb-24">
      {/* Top Profile Summary Header */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Eligibility &amp; AI Priority Dashboard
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

      {/* My Exam Scores Bar / Collapsible Drawer */}
      <section className="rounded-2xl border border-indigo-200/80 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BookOpenCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 sm:text-sm">
                My Exam Scores
              </div>
              <div className="text-[11px] text-slate-500">
                Enter IELTS, TOEFL, DET, SAT, GRE, GMAT, GATE, or CEnT-S/JEE to
                recalculate chances live
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EXAM_DEFINITIONS.filter((def) =>
                Boolean(profile.examScores?.[def.key]?.taken)
              ).map((def) => {
                const sc = profile.examScores?.[def.key]?.score;
                return (
                  <span
                    key={def.key}
                    className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 ring-1 ring-inset ring-indigo-200"
                  >
                    {def.shortLabel}
                    {sc !== undefined ? ` ${sc}` : " Taken"}
                  </span>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setExamDrawerOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <span>{examDrawerOpen ? "Hide Exam Scores" : "Edit Exam Scores"}</span>
            {examDrawerOpen ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>

        {examDrawerOpen && (
          <div className="border-t border-slate-100 px-5 py-4">
            <ExamScoresEditor
              compact
              value={profile.examScores ?? {}}
              onChange={handleExamScoresChange}
            />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                {scoresSavedMsg ? (
                  <span className="font-semibold text-emerald-700">
                    ✓ {scoresSavedMsg}
                  </span>
                ) : (
                  "Scores recalculate chances immediately as you type."
                )}
              </div>
              <button
                type="button"
                disabled={savingScores}
                onClick={handleSaveExamScores}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {savingScores ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Exam Scores
              </button>
            </div>
          </div>
        )}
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
            Eligible / Total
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
            <Sparkles className="h-4 w-4 text-orange-600" />
            Must Apply Picks
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {stats.mustApplyCount}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Wallet className="h-4 w-4 text-sky-600" />
            Lowest Eligible Buffer
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {formatINR(stats.lowestBuffer)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Award className="h-4 w-4 text-indigo-600" />
            Tracked Applications
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {stats.trackedCount}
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
            Seed your Supabase <code>scholarships</code> table with 70+ global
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
          {/* Search, Filter & AI Sort Bar */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_195px_185px_205px]">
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
                  placeholder="Search by scholarship, country, or university..."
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
                <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <select
                  value={countryFilter}
                  onChange={(e) => {
                    setCountryFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Filter by country"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-3 text-xs font-semibold text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white sm:text-sm"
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
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white sm:text-sm"
              >
                <option value="ALL">All Funding Types</option>
                <option value="NEED_BASED">NEED_BASED</option>
                <option value="MERIT_BASED">MERIT_BASED</option>
                <option value="HYBRID">HYBRID</option>
              </select>

              {/* AI Priority / Sort Dropdown */}
              <div className="relative">
                <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-600" />
                <select
                  value={sortMode}
                  onChange={(e) => {
                    setSortMode(e.target.value as SortMode);
                    setCurrentPage(1);
                  }}
                  aria-label="Sort scholarships"
                  className="w-full rounded-xl border border-indigo-200 bg-indigo-50/50 py-2.5 pl-9 pr-3 text-xs font-semibold text-indigo-900 outline-none transition focus:border-indigo-500 focus:bg-white sm:text-sm"
                >
                  <option value="AI_PRIORITY">Sort: AI Suggested Priority</option>
                  <option value="CHANCES_DESC">Sort: Highest Chances</option>
                  <option value="LOWEST_BUFFER">Sort: Lowest Buffer (INR)</option>
                  <option value="EARLIEST_DEADLINE">Sort: Earliest Deadline</option>
                </select>
              </div>
            </div>

            {/* Row 2: Degree Level Tabs + Quick Toggles + Counter */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
              <div className="flex flex-wrap items-center gap-2">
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

                <button
                  type="button"
                  onClick={() => {
                    setExamEligibleOnly((prev) => !prev);
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    examEligibleOnly
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <BookOpenCheck className="h-3.5 w-3.5" />
                  Eligible by My Exam Scores
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNoExamOrWaiverOnly((prev) => !prev);
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    noExamOrWaiverOnly
                      ? "border-sky-300 bg-sky-50 text-sky-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  No Exam / Waiver Available
                </button>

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
                  Tracked ({stats.trackedCount})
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

          {/* Cards Grid */}
          {paginatedResults.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No scholarships match your current search &amp; filter combination.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Show All {allEvaluated.length} Scholarships
              </button>
            </div>
          ) : (
            <>
              <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {paginatedResults.map(({ result, priority }) => {
                  const entry = shortlists[result.scholarship.id];
                  const slugOrId =
                    result.scholarship.slug || result.scholarship.id;
                  return (
                    <ScholarshipCard
                      key={result.scholarship.id}
                      result={result}
                      priority={priority}
                      status={entry?.status ?? "Not Started"}
                      statusSaving={savingId === result.scholarship.id}
                      onStatusChange={handleStatusChange}
                      isCompared={compareSlugs.includes(slugOrId)}
                      compareDisabled={compareSlugs.length >= 4}
                      onToggleCompare={handleToggleCompare}
                    />
                  );
                })}
              </section>

              {/* Pagination */}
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

      {/* Floating Bottom Compare Tray */}
      {comparedItems.length > 0 && (
        <div className="fixed bottom-3 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2 rounded-2xl border border-slate-700/80 bg-slate-900 p-3.5 text-white shadow-2xl sm:bottom-4 sm:w-[calc(100%-2rem)] sm:px-4 sm:py-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-indigo-300">
                <GitCompare className="h-4 w-4" />
                Compare ({comparedItems.length}/4):
              </span>
              {comparedItems.map((item) => (
                <span
                  key={item.slug}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-white"
                >
                  <span>{item.flagEmoji}</span>
                  <span className="max-w-[115px] truncate sm:max-w-[130px]">
                    {item.shortName}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleCompare(item.slug)}
                    className="rounded p-0.5 text-slate-300 hover:bg-white/20 hover:text-white"
                    aria-label={`Remove ${item.name} from compare`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => persistCompare([])}
                className="min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white"
              >
                Clear
              </button>
              <Link
                href={
                  comparedItems.length >= 2
                    ? `/compare?ids=${comparedItems
                        .map((i) => encodeURIComponent(i.slug))
                        .join(",")}`
                    : "#"
                }
                aria-disabled={comparedItems.length < 2}
                onClick={(e) => {
                  if (comparedItems.length < 2) e.preventDefault();
                }}
                className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition sm:flex-none ${
                  comparedItems.length >= 2
                    ? "bg-indigo-600 text-white hover:bg-indigo-500"
                    : "cursor-not-allowed bg-white/10 text-slate-400"
                }`}
              >
                {comparedItems.length < 2
                  ? "Select 1 more to Compare"
                  : `Compare Now (${comparedItems.length}) →`}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
