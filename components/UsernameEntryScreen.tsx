"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  AtSign,
  Check,
  Compass,
  Copy,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import {
  saveLocalAccountSession,
  syncLocalAccountCookiesIfMissing,
} from "@/lib/auth/session-client";
import {
  createUsernameAccount,
  findAccountByUsername,
} from "@/lib/supabase/accounts";
import { createClient } from "@/lib/supabase/client";
import type { UserAccountSession } from "@/lib/types";

type EntryMode = "new" | "returning";

interface UsernameEntryScreenProps {
  initialMode?: EntryMode;
}

export function UsernameEntryScreen({
  initialMode = "new",
}: UsernameEntryScreenProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [mode, setMode] = useState<EntryMode>(initialMode);
  const [nameInput, setNameInput] = useState("");
  const [usernameInput, setUsernameInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdAccount, setCreatedAccount] =
    useState<UserAccountSession | null>(null);
  const [copied, setCopied] = useState(false);

  // Restore session cookies if user already saved an account in localStorage on this device
  useEffect(() => {
    const existing = syncLocalAccountCookiesIfMissing();
    if (existing && !createdAccount) {
      router.replace(nextPath && nextPath !== "/" ? nextPath : "/dashboard");
      router.refresh();
    }
  }, [createdAccount, nextPath, router]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { account, error: createErr } = await createUsernameAccount(
        supabase,
        nameInput
      );

      if (createErr || !account) {
        setError(createErr ?? "Could not create your ScholarPath username.");
        return;
      }

      saveLocalAccountSession(account);
      setCreatedAccount(account);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong. Try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRestoreAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { account, profileData, error: findErr } =
        await findAccountByUsername(supabase, usernameInput);

      if (findErr || !account) {
        setError(findErr ?? "Username not found.");
        return;
      }

      saveLocalAccountSession(account);

      if (nextPath && nextPath !== "/") {
        router.push(nextPath);
      } else if (profileData.profile) {
        router.push("/dashboard");
      } else {
        router.push("/?edit=1");
      }
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not restore account."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopyUsername = async () => {
    if (!createdAccount) return;
    try {
      await navigator.clipboard.writeText(`@${createdAccount.username}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard unavailable
      setCopied(false);
    }
  };

  const handleContinueAfterCreate = () => {
    const target =
      nextPath && nextPath !== "/" ? nextPath : "/?edit=1&welcome=1";
    router.push(target);
    router.refresh();
  };

  return (
    <div className="mx-auto w-full max-w-md py-4 sm:py-8">
      {/* Brand Header */}
      <div className="mb-7 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
          <Compass className="h-6 w-6" />
        </div>
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
          <Sparkles className="h-3.5 w-3.5" />
          <span>No Password Needed</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Start Your ScholarPath
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Enter your name to get a permanent username. Your eligibility scores,
          checklists, CVs, and community posts sync across any device.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {createdAccount ? (
          /* Confirmation Banner after Username Generation */
          <div className="space-y-5">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-left">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                <Check className="h-4 w-4" />
                Account Created for {createdAccount.displayName}
              </div>
              <p className="mt-2 text-sm font-medium text-slate-800">
                Your permanent username:{" "}
                <span className="font-mono text-base font-bold text-indigo-700">
                  @{createdAccount.username}
                </span>{" "}
                — Save this to access your data on any device!
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyUsername}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied @{createdAccount.username}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Username
                    </>
                  )}
                </button>
                <span className="text-[11px] text-emerald-800/80">
                  Permanent &amp; unique — cannot be changed later
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleContinueAfterCreate}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <span>Continue to Eligibility Profile</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            {/* Mode Switcher Tabs */}
            <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("new");
                  setError(null);
                }}
                className={`min-h-[40px] rounded-lg px-2 py-2 text-xs font-semibold transition sm:text-sm ${
                  mode === "new"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                New Student
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("returning");
                  setError(null);
                }}
                className={`min-h-[40px] rounded-lg px-2 py-2 text-xs font-semibold transition sm:text-sm ${
                  mode === "returning"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Already have a username?
              </button>
            </div>

            {error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {mode === "new" ? (
              <form onSubmit={handleCreateAccount} className="space-y-4">
                <div>
                  <label
                    htmlFor="student-name"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Enter your name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="student-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="e.g., Malik Saqib"
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    We&apos;ll instantly generate a permanent unique handle like{" "}
                    <span className="font-mono font-semibold text-slate-700">
                      @malik_4821
                    </span>
                    .
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading || nameInput.trim().length < 2}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>Get Started</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRestoreAccount} className="space-y-4">
                <div>
                  <label
                    htmlFor="permanent-username"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Enter your permanent username
                  </label>
                  <div className="relative">
                    <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="permanent-username"
                      type="text"
                      required
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      placeholder="malik_4821"
                      autoCapitalize="none"
                      autoCorrect="off"
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 font-mono text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Restores your saved marks, exam scores, shortlisted
                    scholarships, checklists, and CV from any device.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading || usernameInput.trim().length < 3}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      <span>Restore My Account</span>
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="mt-6 border-t border-slate-100 pt-4 text-center">
              <Link
                href="/admin/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-indigo-700"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin Sign In</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
