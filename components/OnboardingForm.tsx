"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  FileCheck,
  GraduationCap,
  IndianRupee,
  Loader2,
  Sparkles,
  Target,
  User,
} from "lucide-react";
import { ExamScoresEditor } from "./ExamScoresEditor";
import { formatINR } from "@/lib/format";
import { DEFAULT_SAMPLE_PROFILE, saveLocalExamScores } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import { upsertStudentProfile } from "@/lib/supabase/db";
import { DegreeLevel, ExamReadiness, StudentProfile } from "@/lib/types";

const EDUCATION_OPTIONS = [
  "Class 12 (CBSE / ISC / State Board)",
  "Gap Year (Class 12 Completed)",
  "Undergraduate (1st / 2nd Year)",
  "Bachelor's Final Year / Graduate",
];

const TARGET_LEVELS: { value: DegreeLevel; label: string; desc: string }[] = [
  { value: "UG", label: "UG (Bachelor's)", desc: "3–4 year undergraduate degree" },
  { value: "PG", label: "PG (Master's)", desc: "1–2 year postgraduate degree" },
  { value: "PhD", label: "PhD (Doctorate)", desc: "Research & doctoral fellowship" },
];

const FIELD_OPTIONS = [
  "CS/AI",
  "Engineering",
  "Data Science",
  "Business",
  "Medicine",
  "Economics",
];

const INTAKE_OPTIONS = ["Sept 2027", "Feb 2028", "Sept 2028"];

const INCOME_PRESETS = [
  { label: "₹3.5L", value: 350000 },
  { label: "₹6.5L", value: 650000 },
  { label: "₹12L", value: 1200000 },
  { label: "₹22L", value: 2200000 },
];

const EXAM_OPTIONS: {
  value: ExamReadiness;
  label: string;
  desc: string;
}[] = [
  {
    value: "Not Started",
    label: "Not Started",
    desc: "Haven't started CEnT-S, IELTS, or SAT prep yet",
  },
  {
    value: "Planned",
    label: "Planned",
    desc: "Preparing or planning test dates in next 1–3 months",
  },
  {
    value: "Completed",
    label: "Completed",
    desc: "Already hold valid test scores / MOI readiness",
  },
];

const STEPS = [
  { id: 1, title: "Academic Goal", subtitle: "Degree, field & intake" },
  { id: 2, title: "Scores & Income", subtitle: "Academics & INR budget" },
  { id: 3, title: "Readiness Check", subtitle: "Passport & exam status" },
];

interface OnboardingFormProps {
  userId: string;
  userEmail?: string | null;
  username?: string | null;
  displayName?: string | null;
  isNewAccountWelcome?: boolean;
  initialProfile: StudentProfile | null;
}

export function OnboardingForm({
  userId,
  userEmail,
  username,
  displayName,
  isNewAccountWelcome = false,
  initialProfile,
}: OnboardingFormProps) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedHandle, setCopiedHandle] = useState(false);
  const hasExistingProfile = Boolean(initialProfile);

  const [form, setForm] = useState<StudentProfile>(
    initialProfile ?? {
      fullName:
        displayName || (userEmail ? userEmail.split("@")[0] : ""),
      currentEducation: EDUCATION_OPTIONS[0],
      targetLevel: "UG",
      targetField: "CS/AI",
      targetIntake: "Sept 2027",
      academicPercentage: 82,
      annualFamilyIncomeINR: 650000,
      hasPassport: false,
      examReadiness: "Planned",
    }
  );

  const saveAndNavigate = async (profileToSave: StudentProfile) => {
    setError(null);
    setSaving(true);
    try {
      const supabase = createClient();
      const { error: upsertError } = await upsertStudentProfile(
        supabase,
        userId,
        profileToSave
      );

      if (upsertError) {
        setError(`Could not save profile: ${upsertError}`);
        return;
      }

      saveLocalExamScores(userId, profileToSave.examScores);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save student profile."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLoadSample = async () => {
    setForm(DEFAULT_SAMPLE_PROFILE);
    await saveAndNavigate(DEFAULT_SAMPLE_PROFILE);
  };

  const handleSubmit = async () => {
    const sanitized: StudentProfile = {
      ...form,
      academicPercentage: Math.max(
        0,
        Math.min(100, Number(form.academicPercentage) || 0)
      ),
      annualFamilyIncomeINR: Math.max(
        0,
        Number(form.annualFamilyIncomeINR) || 0
      ),
    };
    await saveAndNavigate(sanitized);
  };

  return (
    <div className="mx-auto max-w-3xl">
      {/* Header Banner */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
            <Sparkles className="h-3.5 w-3.5" />
            <span>2-Layer Eligibility Engine</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {hasExistingProfile
              ? "Update Your Scholarship Profile"
              : "Build Your Overseas Scholarship Profile"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Answer 6 quick questions to calculate your real eligibility, chances
            score, upfront INR buffer, and urgent blockers.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleLoadSample}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 disabled:opacity-60"
        >
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          Try Sample UG Profile
        </button>
      </div>

      {/* Permanent Username Banner */}
      {username && (
        <div
          className={`mb-6 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
            isNewAccountWelcome
              ? "border-emerald-200 bg-emerald-50/90"
              : "border-indigo-200/80 bg-white"
          }`}
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Permanent Account Handle (Read-Only)
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-800">
              <span>Your permanent username:</span>
              <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 font-mono text-sm font-bold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                @{username}
              </span>
              {isNewAccountWelcome && (
                <span className="text-xs font-medium text-emerald-800">
                  — Save this to access your data on any device!
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`@${username}`);
                setCopiedHandle(true);
                setTimeout(() => setCopiedHandle(false), 2000);
              } catch {
                setCopiedHandle(false);
              }
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            {copiedHandle ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy @{username}
              </>
            )}
          </button>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Step Indicator */}
      <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-4">
        {STEPS.map((item) => {
          const isCompleted = step > item.id;
          const isActive = step === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setStep(item.id)}
              className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
                isActive
                  ? "border-indigo-600 bg-white shadow-sm ring-1 ring-indigo-600/10"
                  : isCompleted
                  ? "border-emerald-200 bg-emerald-50/40"
                  : "border-slate-200 bg-white/70 hover:border-slate-300"
              }`}
            >
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                  isActive
                    ? "bg-indigo-600 text-white"
                    : isCompleted
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : item.id}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm">
                  {item.title}
                </div>
                <div className="hidden truncate text-xs text-slate-500 sm:block">
                  {item.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Form Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <label
                htmlFor="fullName"
                className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800"
              >
                <User className="h-4 w-4 text-indigo-600" />
                Full Name
              </label>
              <input
                id="fullName"
                type="text"
                value={form.fullName ?? ""}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g., Aarav Sharma"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            <div>
              <label
                htmlFor="currentEducation"
                className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800"
              >
                <BookOpen className="h-4 w-4 text-indigo-600" />
                Current Education Status
              </label>
              <select
                id="currentEducation"
                value={form.currentEducation}
                onChange={(e) =>
                  setForm({ ...form, currentEducation: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
              >
                {EDUCATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                <GraduationCap className="h-4 w-4 text-indigo-600" />
                Target Degree Level
              </span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {TARGET_LEVELS.map((lvl) => {
                  const selected = form.targetLevel === lvl.value;
                  return (
                    <button
                      key={lvl.value}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, targetLevel: lvl.value })
                      }
                      className={`rounded-xl border p-3.5 text-left transition ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="text-sm font-bold text-slate-900">
                        {lvl.label}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {lvl.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
              {form.targetLevel !== "UG" && (
                <p className="mt-2 text-xs text-amber-700">
                  Note: The seeded scholarships currently target UG tracks —
                  selecting {form.targetLevel} lets you test the degree-level
                  Hard Filter on the dashboard.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="targetField"
                  className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800"
                >
                  <Target className="h-4 w-4 text-indigo-600" />
                  Target Field of Study
                </label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {FIELD_OPTIONS.map((field) => (
                    <button
                      key={field}
                      type="button"
                      onClick={() => setForm({ ...form, targetField: field })}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        form.targetField === field
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {field}
                    </button>
                  ))}
                </div>
                <input
                  id="targetField"
                  type="text"
                  value={form.targetField}
                  onChange={(e) =>
                    setForm({ ...form, targetField: e.target.value })
                  }
                  placeholder="e.g., CS/AI"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Calendar className="h-4 w-4 text-indigo-600" />
                  Target Intake
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {INTAKE_OPTIONS.map((intake) => (
                    <button
                      key={intake}
                      type="button"
                      onClick={() => setForm({ ...form, targetIntake: intake })}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
                        form.targetIntake === intake
                          ? "border-indigo-600 bg-indigo-50/60 text-indigo-900 ring-1 ring-indigo-600"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <span>{intake}</span>
                      {intake === "Sept 2027" && (
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                          Recommended
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-7">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="academicPercentage"
                  className="text-sm font-semibold text-slate-800"
                >
                  Academic Percentage (0–100%)
                </label>
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-sm font-bold text-indigo-700">
                  {form.academicPercentage}%
                </span>
              </div>
              <input
                id="academicPercentage"
                type="range"
                min={0}
                max={100}
                step={1}
                value={form.academicPercentage}
                onChange={(e) =>
                  setForm({
                    ...form,
                    academicPercentage: Number(e.target.value),
                  })
                }
                className="mb-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-indigo-600"
              />
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.academicPercentage}
                  onChange={(e) => {
                    const val = Math.max(
                      0,
                      Math.min(100, Number(e.target.value) || 0)
                    );
                    setForm({ ...form, academicPercentage: val });
                  }}
                  className="w-28 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
                />
                <p className="text-xs text-slate-500">
                  Enter latest Class 11/12 aggregate or current CGPA converted
                  to %. Merit scholarships typically require 65%–70%+.
                </p>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6">
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="annualIncome"
                  className="flex items-center gap-1.5 text-sm font-semibold text-slate-800"
                >
                  <IndianRupee className="h-4 w-4 text-indigo-600" />
                  Annual Family Income (in INR)
                </label>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-sm font-bold text-slate-800">
                  {formatINR(form.annualFamilyIncomeINR)} / yr
                </span>
              </div>

              <div className="mb-3 flex flex-wrap gap-2">
                {INCOME_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() =>
                      setForm({ ...form, annualFamilyIncomeINR: preset.value })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      form.annualFamilyIncomeINR === preset.value
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <input
                id="annualIncome"
                type="number"
                min={0}
                step={25000}
                value={form.annualFamilyIncomeINR}
                onChange={(e) =>
                  setForm({
                    ...form,
                    annualFamilyIncomeINR: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
              />
              <p className="mt-2 text-xs text-slate-500">
                Used for Need-Based caps (e.g., Italy LAZIO DiSCo DSU ISEE
                Parificato ~₹20,00,000 ceiling) and upfront buffer readiness.
              </p>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-7">
            <div>
              <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                <FileCheck className="h-4 w-4 text-indigo-600" />
                Do you currently hold a valid Indian Passport?
              </span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, hasPassport: true })}
                  className={`rounded-xl border p-4 text-left transition ${
                    form.hasPassport
                      ? "border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="text-sm font-bold text-slate-900">
                    Yes, I have a Passport
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Ready for CISIA CEnT-S, DreamApply & visa filing
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setForm({ ...form, hasPassport: false })}
                  className={`rounded-xl border p-4 text-left transition ${
                    !form.hasPassport
                      ? "border-amber-500 bg-amber-50/70 ring-1 ring-amber-500"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="text-sm font-bold text-slate-900">
                    No, not yet
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Will be flagged as an Urgent Blocker with steps
                  </div>
                </button>
              </div>

              {!form.hasPassport && (
                <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Missing passport won&apos;t hide scholarships, but our
                    engine will flag it as an <strong>Urgent Blocker</strong> so
                    you prioritize Passport Seva before January 2027 portals.
                  </span>
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 pt-6">
              <span className="mb-2 block text-sm font-semibold text-slate-800">
                Entrance & English Exam Readiness (CEnT-S / IELTS / SAT)
              </span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {EXAM_OPTIONS.map((opt) => {
                  const selected = form.examReadiness === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, examReadiness: opt.value })
                      }
                      className={`rounded-xl border p-3.5 text-left transition ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="text-sm font-bold text-slate-900">
                        {opt.label}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6">
              <span className="mb-1 block text-sm font-semibold text-slate-800">
                My Exact Exam Scores (Optional — Recalculates Chances Live)
              </span>
              <p className="mb-3 text-xs text-slate-500">
                Mark which exams you have already taken and enter your scores to
                unlock exam-specific matching &amp; micro-badges.
              </p>
              <ExamScoresEditor
                value={form.examScores ?? {}}
                onChange={(nextScores) =>
                  setForm({
                    ...form,
                    examScores: nextScores,
                    examReadiness: Object.values(nextScores).some(
                      (e) => e?.taken
                    )
                      ? "Completed"
                      : form.examReadiness,
                  })
                }
              />
            </div>

            {/* Profile Review Summary */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Profile Snapshot
              </div>
              <div className="grid grid-cols-2 gap-y-2 text-xs sm:grid-cols-3 sm:text-sm">
                <div>
                  <span className="text-slate-500">Target:</span>{" "}
                  <span className="font-semibold text-slate-900">
                    {form.targetLevel} · {form.targetField}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Intake:</span>{" "}
                  <span className="font-semibold text-slate-900">
                    {form.targetIntake}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Academics:</span>{" "}
                  <span className="font-semibold text-slate-900">
                    {form.academicPercentage}%
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Income:</span>{" "}
                  <span className="font-semibold text-slate-900">
                    {formatINR(form.annualFamilyIncomeINR)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Passport:</span>{" "}
                  <span
                    className={`font-semibold ${
                      form.hasPassport ? "text-emerald-700" : "text-amber-700"
                    }`}
                  >
                    {form.hasPassport ? "Ready" : "Missing"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Exams:</span>{" "}
                  <span className="font-semibold text-slate-900">
                    {form.examReadiness}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
          <div>
            {step > 1 ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => setStep(step - 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : hasExistingProfile ? (
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 sm:text-sm"
              >
                Back to Dashboard →
              </button>
            ) : (
              <span className="text-xs text-slate-400">
                Step {step} of 3 · Synced with Supabase
              </span>
            )}
          </div>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving Profile...
                </>
              ) : (
                <>
                  Find My Scholarships
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
