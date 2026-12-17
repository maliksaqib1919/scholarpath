import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/DashboardClient";
import { Navbar } from "@/components/Navbar";
import {
  fetchScholarships,
  fetchUserShortlists,
  getStudentProfile,
} from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const [profile, { scholarships, error: scholarshipsError }, shortlists] =
    await Promise.all([
      getStudentProfile(supabase, user.id),
      fetchScholarships(supabase),
      fetchUserShortlists(supabase, user.id),
    ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar initialUserEmail={user.email ?? null} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <DashboardClient
          userId={user.id}
          initialProfile={profile}
          scholarships={scholarships}
          scholarshipsError={scholarshipsError}
          initialShortlists={shortlists}
        />
      </main>
    </div>
  );
}
