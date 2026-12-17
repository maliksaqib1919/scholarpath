import { redirect } from "next/navigation";
import { CvBuilderClient } from "@/components/CvBuilderClient";
import { Navbar } from "@/components/Navbar";
import { fetchScholarships, getStudentProfile } from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface CvBuilderPageProps {
  searchParams: Promise<{ scholarship?: string }>;
}

export default async function CvBuilderPage({
  searchParams,
}: CvBuilderPageProps) {
  const { scholarship: scholarshipSlug } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/cv-builder");
  }

  const [profile, { scholarships }] = await Promise.all([
    getStudentProfile(supabase, user.id),
    fetchScholarships(supabase),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar initialUserEmail={user.email ?? null} />
      <main className="cv-print-container mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <CvBuilderClient
          scholarships={scholarships}
          initialProfile={profile}
          userEmail={user.email ?? null}
          initialScholarshipSlug={scholarshipSlug ?? null}
        />
      </main>
    </div>
  );
}
