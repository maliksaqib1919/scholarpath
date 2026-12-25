import { redirect } from "next/navigation";
import { CvBuilderClient } from "@/components/CvBuilderClient";
import { Navbar } from "@/components/Navbar";
import { getUnifiedServerSession } from "@/lib/auth/session-server";
import { fetchAccountCvData } from "@/lib/supabase/accounts";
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
  const session = await getUnifiedServerSession(supabase);

  if (!session.effectiveUserId) {
    redirect("/?next=/cv-builder");
  }

  const [profile, { scholarships }, savedCv] = await Promise.all([
    getStudentProfile(supabase, session.effectiveUserId),
    fetchScholarships(supabase),
    session.account
      ? fetchAccountCvData(supabase, session.account.id)
      : Promise.resolve(null),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        initialAccount={session.account}
        initialUserEmail={session.adminEmail}
      />
      <main className="cv-print-container mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <CvBuilderClient
          scholarships={scholarships}
          initialProfile={profile}
          accountId={session.effectiveUserId}
          userEmail={session.adminEmail}
          username={session.username}
          initialScholarshipSlug={scholarshipSlug ?? null}
          initialSavedCv={savedCv}
        />
      </main>
    </div>
  );
}
