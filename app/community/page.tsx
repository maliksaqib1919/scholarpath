import { redirect } from "next/navigation";
import { CommunityClient } from "@/components/CommunityClient";
import { Navbar } from "@/components/Navbar";
import { isAdminEmail } from "@/lib/auth/admin";
import { fetchCommunityFeed } from "@/lib/supabase/community";
import { getStudentProfile } from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/community");
  }

  const [profile, feed] = await Promise.all([
    getStudentProfile(supabase, user.id),
    fetchCommunityFeed(supabase, user.id),
  ]);

  const fallbackName = user.email ? user.email.split("@")[0] : "Student";
  const authorName = profile?.fullName?.trim() || fallbackName;
  const authorBadge = isAdminEmail(user.email)
    ? "Admin"
    : profile?.targetLevel
    ? `${profile.targetLevel} Applicant`
    : "Applicant";

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar initialUserEmail={user.email ?? null} />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <CommunityClient
          initialPosts={feed.posts}
          migrationPending={feed.migrationPending}
          initialError={feed.error}
          currentUserId={user.id}
          currentUserEmail={user.email ?? null}
          authorName={authorName}
          authorBadge={authorBadge}
        />
      </main>
    </div>
  );
}
