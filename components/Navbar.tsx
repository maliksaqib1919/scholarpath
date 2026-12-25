"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  Compass,
  FileText,
  GitCompare,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { isAdminEmail } from "@/lib/auth/admin";
import {
  clearLocalAccountSession,
  syncLocalAccountCookiesIfMissing,
} from "@/lib/auth/session-client";
import { createClient } from "@/lib/supabase/client";
import type { UserAccountSession } from "@/lib/types";

interface NavbarProps {
  initialAccount?: UserAccountSession | null;
  initialUserEmail?: string | null;
}

export function Navbar({ initialAccount, initialUserEmail }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [account, setAccount] = useState<UserAccountSession | null>(
    initialAccount ?? null
  );
  const [userEmail, setUserEmail] = useState<string | null | undefined>(
    initialUserEmail
  );
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setAccount(initialAccount ?? null);
  }, [initialAccount]);

  useEffect(() => {
    const restored = syncLocalAccountCookiesIfMissing();
    if (restored && !initialAccount) {
      setAccount(restored);
    }

    const supabase = createClient();

    if (initialUserEmail === undefined) {
      supabase.auth.getUser().then(({ data }) => {
        setUserEmail(data.user?.email ?? null);
      });
    } else {
      setUserEmail(initialUserEmail);
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [initialAccount, initialUserEmail]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      clearLocalAccountSession();
      const supabase = createClient();
      await supabase.auth.signOut().catch(() => null);
      setAccount(null);
      setUserEmail(null);
      setMobileMenuOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const navItems = [
    {
      href: "/?edit=1",
      label: "Profile",
      icon: UserCheck,
      active: pathname === "/",
    },
    {
      href: "/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      active:
        pathname.startsWith("/dashboard") ||
        pathname.startsWith("/scholarships"),
    },
    {
      href: "/universities",
      label: "Colleges & ROI",
      icon: Building2,
      active: pathname.startsWith("/universities"),
    },
    {
      href: "/compare",
      label: "Compare",
      icon: GitCompare,
      active: pathname.startsWith("/compare"),
    },
    {
      href: "/cv-builder",
      label: "CV Builder",
      icon: FileText,
      active: pathname.startsWith("/cv-builder"),
    },
    {
      href: "/community",
      label: "Community",
      icon: Users,
      active: pathname.startsWith("/community"),
    },
    ...(isAdminEmail(userEmail)
      ? [
          {
            href: "/admin",
            label: "Admin",
            icon: ShieldCheck,
            active: pathname.startsWith("/admin"),
          },
        ]
      : []),
  ];

  const adminActive = isAdminEmail(userEmail);
  const isLoggedIn = Boolean(account || adminActive);
  const displayHandle = account
    ? `@${account.username}`
    : adminActive
    ? userEmail
    : null;

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href={isLoggedIn ? "/dashboard" : "/"}
          className="flex min-w-0 items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-90"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
            <Compass className="h-5 w-5" />
          </div>
          <div className="flex min-w-0 flex-col">
            <div className="flex items-center gap-2">
              <span className="truncate text-base font-bold tracking-tight text-slate-900">
                ScholarPath
              </span>
              <span className="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200 sm:inline-block">
                India → Global
              </span>
            </div>
            <span className="hidden text-[11px] text-slate-500 sm:block">
              Overseas Scholarship Roadmap
            </span>
          </div>
        </Link>

        {/* Desktop Nav (>= md) */}
        <nav className="hidden items-center gap-1.5 md:flex">
          {isLoggedIn ? (
            <>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors lg:text-sm ${
                      item.active
                        ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {displayHandle && (
                <span
                  title={
                    account
                      ? `${account.displayName} (@${account.username} — permanent)`
                      : displayHandle
                  }
                  className="hidden max-w-[155px] truncate rounded-lg bg-indigo-50 px-2.5 py-1.5 font-mono text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200 xl:inline-block"
                >
                  {displayHandle}
                </span>
              )}

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                title="Switch Account / Logout"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 lg:text-sm"
              >
                {loggingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                <span>Switch Account / Logout</span>
              </button>
            </>
          ) : (
            pathname !== "/" &&
            pathname !== "/auth" &&
            pathname !== "/login" && (
              <Link
                href="/auth"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                <LogIn className="h-4 w-4" />
                <span>Get Started</span>
              </Link>
            )
          )}
        </nav>

        {/* Mobile Controls (< md) */}
        <div className="flex items-center gap-2 md:hidden">
          {isLoggedIn ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          ) : (
            pathname !== "/" &&
            pathname !== "/auth" &&
            pathname !== "/login" && (
              <Link
                href="/auth"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                <LogIn className="h-4 w-4" />
                <span>Get Started</span>
              </Link>
            )
          )}
        </div>
      </div>

      {/* Slide-Down Mobile Menu (< md) */}
      {isLoggedIn && mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3 shadow-lg md:hidden">
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600">
            <span className="truncate">
              Signed in as{" "}
              <strong className="text-slate-900">
                {account ? account.displayName : userEmail}
              </strong>
            </span>
            {account && (
              <span className="shrink-0 rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                @{account.username}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    item.active
                      ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="mt-1 flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/60 px-3.5 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
            >
              {loggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4 shrink-0" />
              )}
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
