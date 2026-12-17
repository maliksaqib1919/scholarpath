import { redirect } from "next/navigation";
import { CompareClient } from "@/components/CompareClient";
import { Navbar } from "@/components/Navbar";
import { fetchScholarships, getStudentProfile } from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface ComparePageProps {
  searchParams: Promise<{ ids?: string }>;
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const { ids } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/compare");
  }

  const [profile, { scholarships }] = await Promise.all([
    getStudentProfile(supabase, user.id),
    fetchScholarships(supabase),
  ]);

  const initialIds = ids
    ? ids
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar initialUserEmail={user.email ?? null} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <CompareClient
          scholarships={scholarships}
          initialProfile={profile}
          initialIdsFromUrl={initialIds}
        />
      </main>
    </div>
  );
}
