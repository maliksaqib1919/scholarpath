import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/DashboardClient";
import { Navbar } from "@/components/Navbar";
import { getUnifiedServerSession } from "@/lib/auth/session-server";
import {
  fetchScholarships,
  fetchUserShortlists,
  getStudentProfile,
} from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const session = await getUnifiedServerSession(supabase);

  if (!session.effectiveUserId) {
    redirect("/?next=/dashboard");
  }

  const [profile, { scholarships, error: scholarshipsError }, shortlists] =
    await Promise.all([
      getStudentProfile(supabase, session.effectiveUserId),
      fetchScholarships(supabase),
      fetchUserShortlists(supabase, session.effectiveUserId),
    ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        initialAccount={session.account}
        initialUserEmail={session.adminEmail}
      />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <DashboardClient
          userId={session.effectiveUserId}
          initialProfile={profile}
          scholarships={scholarships}
          scholarshipsError={scholarshipsError}
          initialShortlists={shortlists}
        />
      </main>
    </div>
  );
}
