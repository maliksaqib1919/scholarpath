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
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface NavbarProps {
  initialUserEmail?: string | null;
}

export function Navbar({ initialUserEmail }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null | undefined>(
    initialUserEmail
  );
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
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
  }, [initialUserEmail]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setUserEmail(null);
      router.push("/login");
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
      href: "/admin",
      label: "Admin",
      icon: ShieldCheck,
      active: pathname.startsWith("/admin"),
    },
  ];

  const isLoggedIn = Boolean(userEmail);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href={isLoggedIn ? "/dashboard" : "/login"}
          className="flex items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-90"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
            <Compass className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-900">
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

        <nav className="flex items-center gap-1 sm:gap-1.5">
          {isLoggedIn ? (
            <>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-colors sm:px-2.5 sm:text-sm ${
                      item.active
                        ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="hidden md:inline">{item.label}</span>
                  </Link>
                );
              })}

              <span className="hidden max-w-[140px] truncate rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-600 xl:inline-block">
                {userEmail}
              </span>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 sm:px-3 sm:text-sm"
              >
                {loggingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            pathname !== "/login" && (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 sm:text-sm"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In</span>
              </Link>
            )
          )}
        </nav>
      </div>
    </header>
  );
}
