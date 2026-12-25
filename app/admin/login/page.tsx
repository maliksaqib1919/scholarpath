import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { Navbar } from "@/components/Navbar";
import { isAdminEmail } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && isAdminEmail(user.email)) {
    redirect("/admin");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar initialUserEmail={user?.email ?? null} />
      <main className="mx-auto flex max-w-7xl items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        <AuthForm />
      </main>
    </div>
  );
}
