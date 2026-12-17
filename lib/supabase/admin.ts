import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { isAdminEmail } from "@/lib/auth/admin";
import { getSupabaseEnv } from "./env";
import { createClient as createServerClient } from "./server";

export async function getAuthorizedWriteClient() {
  const ssrClient = await createServerClient();
  const {
    data: { user },
  } = await ssrClient.auth.getUser();

  if (!user) {
    return {
      user: null,
      client: null,
      error: "Authentication required.",
      status: 401 as const,
    };
  }

  if (!isAdminEmail(user.email)) {
    return {
      user: null,
      client: null,
      error: "Forbidden: Admin access is restricted to the administrator account.",
      status: 403 as const,
    };
  }

  const secretKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (secretKey) {
    const { supabaseUrl } = getSupabaseEnv();
    const adminClient = createSupabaseJsClient(supabaseUrl, secretKey, {
      auth: { persistSession: false },
    });
    return { user, client: adminClient, error: null, status: 200 as const };
  }

  return { user, client: ssrClient, error: null, status: 200 as const };
}
