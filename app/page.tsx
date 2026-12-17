import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { OnboardingForm } from "@/components/OnboardingForm";
import { getStudentProfile } from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ edit?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const { edit } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const existingProfile = await getStudentProfile(supabase, user.id);

  // Auto-load Dashboard directly if the user already has a saved profile in Supabase
  if (existingProfile && edit !== "1") {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar initialUserEmail={user.email ?? null} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <OnboardingForm
          userId={user.id}
          userEmail={user.email ?? null}
          initialProfile={existingProfile}
        />
      </main>
    </div>
  );
}
