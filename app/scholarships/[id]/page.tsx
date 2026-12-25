import { notFound, redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { RoadmapDetailClient } from "@/components/RoadmapDetailClient";
import { getUnifiedServerSession } from "@/lib/auth/session-server";
import {
  fetchScholarshipByIdOrSlug,
  fetchUserShortlistByScholarship,
  getStudentProfile,
} from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface ScholarshipPageProps {
  params: Promise<{ id: string }>;
}

export default async function ScholarshipDetailPage({
  params,
}: ScholarshipPageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const session = await getUnifiedServerSession(supabase);

  if (!session.effectiveUserId) {
    redirect(`/?next=${encodeURIComponent(`/scholarships/${id}`)}`);
  }

  const { scholarship } = await fetchScholarshipByIdOrSlug(supabase, id);

  if (!scholarship) {
    notFound();
  }

  const [profile, shortlistState] = await Promise.all([
    getStudentProfile(supabase, session.effectiveUserId),
    fetchUserShortlistByScholarship(
      supabase,
      session.effectiveUserId,
      scholarship.id
    ),
  ]);

  return (
    <div className="min-h-screen bg-slate-50 pb-20 lg:pb-12">
      <Navbar
        initialAccount={session.account}
        initialUserEmail={session.adminEmail}
      />
      <RoadmapDetailClient
        userId={session.effectiveUserId}
        scholarship={scholarship}
        initialProfile={profile}
        initialStatus={shortlistState.status}
        initialCheckedDocs={shortlistState.completedSteps}
        initialAiRoadmap={shortlistState.aiRoadmap}
      />
    </div>
  );
}
