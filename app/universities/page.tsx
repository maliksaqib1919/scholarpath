import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { UniversitiesClient } from "@/components/UniversitiesClient";
import { getUnifiedServerSession } from "@/lib/auth/session-server";
import {
  fetchScholarships,
  fetchUniversities,
  getStudentProfile,
} from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function UniversitiesPage() {
  const supabase = await createClient();
  const session = await getUnifiedServerSession(supabase);

  if (!session.effectiveUserId) {
    redirect("/?next=/universities");
  }

  const [profile, { universities }, { scholarships }] = await Promise.all([
    getStudentProfile(supabase, session.effectiveUserId),
    fetchUniversities(supabase),
    fetchScholarships(supabase),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        initialAccount={session.account}
        initialUserEmail={session.adminEmail}
      />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <UniversitiesClient
          userId={session.effectiveUserId}
          initialProfile={profile}
          universities={universities}
          scholarships={scholarships}
        />
      </main>
    </div>
  );
}
