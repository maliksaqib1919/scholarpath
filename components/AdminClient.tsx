"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileUp,
  Loader2,
  PlusCircle,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  parseBulkInput,
  type RawScholarshipInput,
  SAMPLE_JSON_TEMPLATE,
} from "@/lib/admin-import";
import { formatINR } from "@/lib/format";
import type { DegreeLevel, Scholarship, ScholarshipType } from "@/lib/types";

type AdminTab = "bulk" | "manage";

interface AdminClientProps {
  initialScholarships: Scholarship[];
  fetchError: string | null;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function AdminClient({
  initialScholarships,
  fetchError,
}: AdminClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>("bulk");
  const [scholarships, setScholarships] =
    useState<Scholarship[]>(initialScholarships);

  // Tab 1: Bulk Import state
  const [rawInput, setRawInput] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  // Tab 2: Manage Scholarships state
  const [searchQuery, setSearchQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [manageError, setManageError] = useState<string | null>(null);
  const [manageSuccess, setManageSuccess] = useState<string | null>(null);
  const [addingSingle, setAddingSingle] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);

  const [manualForm, setManualForm] = useState({
    name: "",
    slug: "",
    country: "",
    target_university: "",
    level: "PG" as DegreeLevel,
    scholarship_type: "MERIT_BASED" as ScholarshipType,
    official_url: "",
    min_percentage: "70",
    avg_selected_percentage: "84",
    max_income_inr: "",
    tuition_waiver_percent: "100",
    application_fee_inr: "0",
    upfront_buffer_inr: "120000",
    annual_stipend_text: "",
    passport_required_for_exam: true,
    required_documents_text:
      "Valid Indian Passport — Mandatory for portal & visa.\nOfficial Transcripts & Degree Certificate — MEA Apostille if required.\nStatement of Purpose & 2 Letters of Recommendation",
    other_benefits_text: "",
  });

  // Parse bulk input in real time
  const bulkPreview = useMemo(() => parseBulkInput(rawInput), [rawInput]);

  const validRows = useMemo(
    () => bulkPreview.rows.filter((r) => r.normalized !== null),
    [bulkPreview.rows]
  );
  const invalidCount = bulkPreview.rows.length - validRows.length;

  const handleDownloadTemplate = () => {
    const json = JSON.stringify(SAMPLE_JSON_TEMPLATE, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "scholarpath-scholarships-template.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportSuccess(null);
    setUploadedFileName(file.name);
    const content = await file.text();
    setRawInput(content);
  };

  const handleBulkImport = async () => {
    if (validRows.length === 0 || invalidCount > 0) return;
    setImportError(null);
    setImportSuccess(null);
    setImporting(true);

    try {
      const payload = validRows.map((r) => r.normalized!);
      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scholarships: payload }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        count?: number;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setImportError(data.error ?? "Failed to import scholarships.");
        return;
      }

      setImportSuccess(
        `Successfully imported/updated ${data.count ?? payload.length} scholarship(s) into Supabase.`
      );
      router.refresh();
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Network error during import."
      );
    } finally {
      setImporting(false);
    }
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setManageError(null);
    setManageSuccess(null);
    setAddingSingle(true);

    try {
      const requiredDocs = manualForm.required_documents_text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const otherBenefits = manualForm.other_benefits_text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      const payload: RawScholarshipInput = {
        slug: manualForm.slug.trim(),
        name: manualForm.name.trim(),
        country: manualForm.country.trim(),
        target_university: manualForm.target_university.trim() || null,
        level: manualForm.level,
        scholarship_type: manualForm.scholarship_type,
        official_url: manualForm.official_url.trim(),
        min_percentage: Number(manualForm.min_percentage) || 60,
        avg_selected_percentage:
          Number(manualForm.avg_selected_percentage) || 80,
        max_income_inr: manualForm.max_income_inr.trim()
          ? Number(manualForm.max_income_inr)
          : null,
        tuition_waiver_percent: Number(manualForm.tuition_waiver_percent) || 100,
        application_fee_inr: Number(manualForm.application_fee_inr) || 0,
        upfront_buffer_inr: Number(manualForm.upfront_buffer_inr) || 0,
        annual_stipend_text: manualForm.annual_stipend_text.trim() || null,
        passport_required_for_exam: manualForm.passport_required_for_exam,
        required_documents: requiredDocs,
        other_benefits: otherBenefits,
      };

      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scholarships: [payload] }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        items?: Array<{ id: string; slug: string; name: string }>;
      };

      if (!res.ok || !data.ok) {
        setManageError(data.error ?? "Failed to add scholarship.");
        return;
      }

      setManageSuccess(
        `Saved "${manualForm.name}" (${manualForm.slug}) to Supabase.`
      );
      setManualForm({
        name: "",
        slug: "",
        country: "",
        target_university: "",
        level: "PG",
        scholarship_type: "MERIT_BASED",
        official_url: "",
        min_percentage: "70",
        avg_selected_percentage: "84",
        max_income_inr: "",
        tuition_waiver_percent: "100",
        application_fee_inr: "0",
        upfront_buffer_inr: "120000",
        annual_stipend_text: "",
        passport_required_for_exam: true,
        required_documents_text:
          "Valid Indian Passport — Mandatory for portal & visa.\nOfficial Transcripts & Degree Certificate — MEA Apostille if required.\nStatement of Purpose & 2 Letters of Recommendation",
        other_benefits_text: "",
      });
      setSlugTouched(false);
      router.refresh();
    } catch (err) {
      setManageError(
        err instanceof Error ? err.message : "Error adding scholarship."
      );
    } finally {
      setAddingSingle(false);
    }
  };

  const handleDelete = async (scholarship: Scholarship) => {
    setManageError(null);
    setManageSuccess(null);
    setDeletingId(scholarship.id);

    try {
      const res = await fetch(`/api/admin/scholarships/${scholarship.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !data.ok) {
        setManageError(data.error ?? "Could not delete scholarship.");
        return;
      }

      setScholarships((prev) => prev.filter((s) => s.id !== scholarship.id));
      setManageSuccess(`Deleted "${scholarship.name}" from database.`);
      router.refresh();
    } catch (err) {
      setManageError(
        err instanceof Error ? err.message : "Network error while deleting."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const filteredExisting = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return scholarships;
    return scholarships.filter((s) =>
      `${s.name} ${s.slug} ${s.country} ${s.universityOrBody}`
        .toLowerCase()
        .includes(q)
    );
  }, [scholarships, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Admin Dataset Console</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Manage & Bulk Import Global Scholarships
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Upload JSON or CSV batches, validate against your Supabase{" "}
            <code>scholarships</code> schema, or add &amp; delete entries.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
            <Database className="mr-1.5 inline h-3.5 w-3.5 text-indigo-600" />
            {scholarships.length} Active in DB
          </div>
          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
          >
            View Dashboard →
          </Link>
        </div>
      </section>

      {fetchError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab("bulk")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
            activeTab === "bulk"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          Bulk Import (JSON / CSV)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("manage")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
            activeTab === "manage"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <PlusCircle className="h-4 w-4" />
          Manage Scholarships ({scholarships.length})
        </button>
      </div>

      {/* TAB 1: BULK IMPORT */}
      {activeTab === "bulk" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Upload File or Paste JSON / CSV
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Required columns: <code>slug</code>, <code>name</code>,{" "}
                  <code>country</code>, <code>level</code> (UG/PG/PhD),{" "}
                  <code>scholarship_type</code> (NEED_BASED/MERIT_BASED/HYBRID),{" "}
                  <code>official_url</code>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700"
                >
                  <Download className="h-4 w-4 text-indigo-600" />
                  Download Sample JSON Template
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.csv,application/json,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600"
                >
                  <FileUp className="h-4 w-4" />
                  Upload .json / .csv
                </button>
              </div>
            </div>

            {uploadedFileName && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-800">
                <span>Loaded file: {uploadedFileName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setUploadedFileName(null);
                    setRawInput("");
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="rounded p-0.5 hover:bg-indigo-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="mt-4">
              <textarea
                rows={9}
                value={rawInput}
                onChange={(e) => {
                  setRawInput(e.target.value);
                  setImportError(null);
                  setImportSuccess(null);
                }}
                placeholder={`Paste a JSON array or CSV here...\n\nExample JSON:\n[\n  {\n    "slug": "daad-ai-pg",\n    "name": "DAAD AI Master's Grant",\n    "country": "Germany",\n    "target_university": "TU Munich",\n    "level": "PG",\n    "scholarship_type": "MERIT_BASED",\n    "annual_stipend_text": "€992/mo",\n    "official_url": "https://www.daad.de/en/"\n  }\n]`}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 font-mono text-xs text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            {bulkPreview.parseError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{bulkPreview.parseError}</span>
              </div>
            )}

            {importError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{importError}</span>
              </div>
            )}

            {importSuccess && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{importSuccess}</span>
              </div>
            )}
          </section>

          {/* Preview Table */}
          {bulkPreview.rows.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Parsed Preview ({bulkPreview.rows.length} row
                    {bulkPreview.rows.length === 1 ? "" : "s"} ·{" "}
                    {bulkPreview.format.toUpperCase()})
                  </h3>
                  <p className="text-xs text-slate-500">
                    <span className="font-semibold text-emerald-700">
                      {validRows.length} valid
                    </span>{" "}
                    ·{" "}
                    <span
                      className={`font-semibold ${
                        invalidCount > 0 ? "text-rose-700" : "text-slate-500"
                      }`}
                    >
                      {invalidCount} with validation errors
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  disabled={
                    importing || validRows.length === 0 || invalidCount > 0
                  }
                  onClick={handleBulkImport}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none sm:text-sm"
                >
                  {importing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Importing to Supabase...
                    </>
                  ) : (
                    <>
                      <UploadCloud className="h-4 w-4" />
                      Import to Database ({validRows.length})
                    </>
                  )}
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3.5 py-2.5">#</th>
                      <th className="px-3.5 py-2.5">Name &amp; Slug</th>
                      <th className="px-3.5 py-2.5">Country</th>
                      <th className="px-3.5 py-2.5">Level</th>
                      <th className="px-3.5 py-2.5">Stipend</th>
                      <th className="px-3.5 py-2.5">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {bulkPreview.rows.map((row) => {
                      const hasErrors = row.errors.length > 0;
                      return (
                        <tr
                          key={row.rowIndex}
                          className={hasErrors ? "bg-rose-50/40" : ""}
                        >
                          <td className="px-3.5 py-3 font-medium text-slate-500">
                            {row.rowIndex}
                          </td>
                          <td className="px-3.5 py-3">
                            <div className="font-semibold text-slate-900">
                              {String(row.raw.name ?? "") || (
                                <span className="text-rose-600 italic">
                                  Missing name
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {String(row.raw.slug ?? "") || (
                                <span className="text-rose-600">
                                  missing slug
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3.5 py-3 text-slate-700">
                            {String(row.raw.country ?? "") || (
                              <span className="text-rose-600 italic">
                                Missing
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                              {String(row.raw.level ?? "") || "—"}
                            </span>
                          </td>
                          <td className="px-3.5 py-3 text-slate-700">
                            {String(row.raw.annual_stipend_text ?? "") || "—"}
                          </td>
                          <td className="px-3.5 py-3">
                            {hasErrors ? (
                              <div className="space-y-1 text-rose-700">
                                {row.errors.map((err) => (
                                  <div key={err} className="font-medium">
                                    • {err}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                                <CheckCircle2 className="h-3 w-3" />
                                Ready
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: MANAGE SCHOLARSHIPS */}
      {activeTab === "manage" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[440px_1fr]">
          {/* Left: Manual Add Form */}
          <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-bold text-slate-900">
              Add Single Scholarship
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Upserts directly into <code>scholarships</code> by{" "}
              <code>slug</code>.
            </p>

            {manageError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{manageError}</span>
              </div>
            )}

            {manageSuccess && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{manageSuccess}</span>
              </div>
            )}

            <form onSubmit={handleManualAdd} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Scholarship Name *
                </label>
                <input
                  type="text"
                  required
                  value={manualForm.name}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setManualForm((prev) => ({
                      ...prev,
                      name: nextName,
                      slug: slugTouched ? prev.slug : slugify(nextName),
                    }));
                  }}
                  placeholder="e.g., ETH Zurich Excellence Fellowship"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Slug (unique) *
                  </label>
                  <input
                    type="text"
                    required
                    value={manualForm.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setManualForm({ ...manualForm, slug: e.target.value });
                    }}
                    placeholder="eth-zurich-esop"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Country *
                  </label>
                  <input
                    type="text"
                    required
                    value={manualForm.country}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, country: e.target.value })
                    }
                    placeholder="Switzerland"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Target University / Body
                </label>
                <input
                  type="text"
                  value={manualForm.target_university}
                  onChange={(e) =>
                    setManualForm({
                      ...manualForm,
                      target_university: e.target.value,
                    })
                  }
                  placeholder="ETH Zurich"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Degree Level *
                  </label>
                  <select
                    value={manualForm.level}
                    onChange={(e) =>
                      setManualForm({
                        ...manualForm,
                        level: e.target.value as DegreeLevel,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                  >
                    <option value="UG">UG</option>
                    <option value="PG">PG</option>
                    <option value="PhD">PhD</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Scholarship Type *
                  </label>
                  <select
                    value={manualForm.scholarship_type}
                    onChange={(e) =>
                      setManualForm({
                        ...manualForm,
                        scholarship_type: e.target.value as ScholarshipType,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                  >
                    <option value="MERIT_BASED">MERIT_BASED</option>
                    <option value="NEED_BASED">NEED_BASED</option>
                    <option value="HYBRID">HYBRID</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Official URL *
                </label>
                <input
                  type="url"
                  required
                  value={manualForm.official_url}
                  onChange={(e) =>
                    setManualForm({
                      ...manualForm,
                      official_url: e.target.value,
                    })
                  }
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Annual Stipend Summary
                </label>
                <input
                  type="text"
                  value={manualForm.annual_stipend_text}
                  onChange={(e) =>
                    setManualForm({
                      ...manualForm,
                      annual_stipend_text: e.target.value,
                    })
                  }
                  placeholder="e.g., 100% Tuition + €992/mo"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Min %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={manualForm.min_percentage}
                    onChange={(e) =>
                      setManualForm({
                        ...manualForm,
                        min_percentage: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Tuition %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={manualForm.tuition_waiver_percent}
                    onChange={(e) =>
                      setManualForm({
                        ...manualForm,
                        tuition_waiver_percent: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Buffer (INR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={manualForm.upfront_buffer_inr}
                    onChange={(e) =>
                      setManualForm({
                        ...manualForm,
                        upfront_buffer_inr: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
              </div>

              {(manualForm.scholarship_type === "NEED_BASED" ||
                manualForm.scholarship_type === "HYBRID") && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Max Family Income (INR, optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={manualForm.max_income_inr}
                    onChange={(e) =>
                      setManualForm({
                        ...manualForm,
                        max_income_inr: e.target.value,
                      })
                    }
                    placeholder="e.g., 2000000"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Required Documents (one per line)
                </label>
                <textarea
                  rows={3}
                  value={manualForm.required_documents_text}
                  onChange={(e) =>
                    setManualForm({
                      ...manualForm,
                      required_documents_text: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={manualForm.passport_required_for_exam}
                  onChange={(e) =>
                    setManualForm({
                      ...manualForm,
                      passport_required_for_exam: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Passport required before exam / portal registration
              </label>

              <button
                type="submit"
                disabled={addingSingle}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {addingSingle ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving Scholarship...
                  </>
                ) : (
                  <>
                    <PlusCircle className="h-4 w-4" />
                    Save Scholarship
                  </>
                )}
              </button>
            </form>
          </section>

          {/* Right: Searchable Existing Scholarships List */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Existing Scholarships ({filteredExisting.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Live records from Supabase <code>scholarships</code> table
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, slug, country..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>
            </div>

            <div className="max-h-[720px] space-y-2.5 overflow-y-auto pr-1">
              {filteredExisting.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  No matching scholarships found.
                </div>
              ) : (
                filteredExisting.map((item) => {
                  const isDeleting = deletingId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5 transition hover:border-slate-300 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-base">{item.flagEmoji}</span>
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            {item.country}
                          </span>
                          <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                            {item.degreeLevels.join("/")}
                          </span>
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                            {item.scholarshipType}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-sm font-bold text-slate-900">
                          {item.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                          <span className="font-mono">{item.slug}</span>
                          <span>Buffer: {formatINR(item.upfrontBufferINR)}</span>
                          {item.annualStipendSummary && (
                            <span>{item.annualStipendSummary}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                          href={`/scholarships/${item.slug || item.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          View
                        </Link>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDelete(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                        >
                          {isDeleting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
