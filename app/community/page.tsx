import { redirect } from "next/navigation";
import { CommunityClient } from "@/components/CommunityClient";
import { Navbar } from "@/components/Navbar";
import { getUnifiedServerSession } from "@/lib/auth/session-server";
import { fetchCommunityFeed } from "@/lib/supabase/community";
import { getStudentProfile } from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const supabase = await createClient();
  const session = await getUnifiedServerSession(supabase);

  if (!session.effectiveUserId) {
    redirect("/?next=/community");
  }

  const [profile, feed] = await Promise.all([
    getStudentProfile(supabase, session.effectiveUserId),
    fetchCommunityFeed(supabase, session.effectiveUserId),
  ]);

  const authorName =
    profile?.fullName?.trim() || session.displayName || "Student";
  const authorBadge = session.isAdmin
    ? "Admin"
    : profile?.targetLevel
    ? `${profile.targetLevel} Applicant`
    : "Applicant";

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        initialAccount={session.account}
        initialUserEmail={session.adminEmail}
      />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <CommunityClient
          initialPosts={feed.posts}
          migrationPending={feed.migrationPending}
          initialError={feed.error}
          currentUserId={session.effectiveUserId}
          currentAccountId={session.account?.id ?? null}
          currentUsername={session.username}
          currentUserEmail={session.adminEmail}
          authorName={authorName}
          authorBadge={authorBadge}
        />
      </main>
    </div>
  );
}
