import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { OnboardingForm } from "@/components/OnboardingForm";
import { UsernameEntryScreen } from "@/components/UsernameEntryScreen";
import { getUnifiedServerSession } from "@/lib/auth/session-server";
import { getStudentProfile } from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ edit?: string; welcome?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const { edit, welcome } = await searchParams;
  const supabase = await createClient();
  const session = await getUnifiedServerSession(supabase);

  if (!session.effectiveUserId) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar initialUserEmail={session.adminEmail} />
        <main className="mx-auto flex max-w-7xl items-center justify-center px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
          <Suspense
            fallback={
              <div className="h-96 w-full max-w-md animate-pulse rounded-2xl bg-slate-200/70" />
            }
          >
            <UsernameEntryScreen />
          </Suspense>
        </main>
      </div>
    );
  }

  const existingProfile = await getStudentProfile(
    supabase,
    session.effectiveUserId
  );

  // Auto-load Dashboard directly if the user already has a saved profile
  if (existingProfile && edit !== "1") {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        initialAccount={session.account}
        initialUserEmail={session.adminEmail}
      />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <OnboardingForm
          userId={session.effectiveUserId}
          userEmail={session.adminEmail}
          username={session.username}
          displayName={session.displayName}
          isNewAccountWelcome={welcome === "1"}
          initialProfile={existingProfile}
        />
      </main>
    </div>
  );
}
