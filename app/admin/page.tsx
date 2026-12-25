import { redirect } from "next/navigation";
import { AdminClient } from "@/components/AdminClient";
import { Navbar } from "@/components/Navbar";
import { isAdminEmail } from "@/lib/auth/admin";
import { getServerAccountSession } from "@/lib/auth/session-server";
import { fetchScholarships } from "@/lib/supabase/db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();
  const [{ data: { user } }, account] = await Promise.all([
    supabase.auth.getUser(),
    getServerAccountSession(),
  ]);

  if (!user) {
    redirect("/admin/login");
  }

  if (!isAdminEmail(user.email)) {
    redirect("/dashboard");
  }

  const { scholarships, error } = await fetchScholarships(supabase);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar initialAccount={account} initialUserEmail={user.email ?? null} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <AdminClient initialScholarships={scholarships} fetchError={error} />
      </main>
    </div>
  );
}
