import { notFound, redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { RoadmapDetailClient } from "@/components/RoadmapDetailClient";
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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/scholarships/${id}`)}`);
  }

  const { scholarship } = await fetchScholarshipByIdOrSlug(supabase, id);

  if (!scholarship) {
    notFound();
  }

  const [profile, shortlistState] = await Promise.all([
    getStudentProfile(supabase, user.id),
    fetchUserShortlistByScholarship(supabase, user.id, scholarship.id),
  ]);

  return (
    <div className="min-h-screen bg-slate-50 pb-20 lg:pb-12">
      <Navbar initialUserEmail={user.email ?? null} />
      <RoadmapDetailClient
        userId={user.id}
        scholarship={scholarship}
        initialProfile={profile}
        initialStatus={shortlistState.status}
        initialCheckedDocs={shortlistState.completedSteps}
        initialAiRoadmap={shortlistState.aiRoadmap}
      />
    </div>
  );
}
