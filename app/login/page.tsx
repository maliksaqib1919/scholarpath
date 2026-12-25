import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { UsernameEntryScreen } from "@/components/UsernameEntryScreen";
import { getUnifiedServerSession } from "@/lib/auth/session-server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const supabase = await createClient();
  const session = await getUnifiedServerSession(supabase);

  if (session.effectiveUserId) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto flex max-w-7xl items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <div className="h-96 w-full max-w-md animate-pulse rounded-2xl bg-slate-200/70" />
          }
        >
          <UsernameEntryScreen initialMode="returning" />
        </Suspense>
      </main>
    </div>
  );
}
