import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { UniversitiesClient } from "@/components/UniversitiesClient";
import {
  fetchScholarships,
  fetchUniversities,
  getStudentProfile,
} from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function UniversitiesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/universities");
  }

  const [profile, { universities }, { scholarships }] = await Promise.all([
    getStudentProfile(supabase, user.id),
    fetchUniversities(supabase),
    fetchScholarships(supabase),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar initialUserEmail={user.email ?? null} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <UniversitiesClient
          userId={user.id}
          initialProfile={profile}
          universities={universities}
          scholarships={scholarships}
        />
      </main>
    </div>
  );
}
