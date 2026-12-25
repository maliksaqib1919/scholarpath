import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isAdminEmail } from "@/lib/auth/admin";
import type { UserAccountSession } from "@/lib/types";
import {
  ACCOUNT_ID_COOKIE,
  ACCOUNT_NAME_COOKIE,
  ACCOUNT_USERNAME_COOKIE,
} from "./session-shared";

export async function getServerAccountSession(): Promise<UserAccountSession | null> {
  const cookieStore = await cookies();
  const id = cookieStore.get(ACCOUNT_ID_COOKIE)?.value?.trim();
  const username = cookieStore.get(ACCOUNT_USERNAME_COOKIE)?.value?.trim();
  const displayName = cookieStore.get(ACCOUNT_NAME_COOKIE)?.value?.trim();

  if (!id || !username) {
    return null;
  }

  return {
    id,
    username,
    displayName: displayName || username,
  };
}

export interface UnifiedServerSession {
  account: UserAccountSession | null;
  adminEmail: string | null;
  isAdmin: boolean;
  effectiveUserId: string | null;
  username: string | null;
  displayName: string;
}

export async function getUnifiedServerSession(
  supabase: SupabaseClient
): Promise<UnifiedServerSession> {
  const [cookieAccount, authResult] = await Promise.all([
    getServerAccountSession(),
    supabase.auth.getUser(),
  ]);

  const authUser = authResult.data.user;
  const adminEmail =
    authUser && isAdminEmail(authUser.email) ? authUser.email ?? null : null;
  const isAdmin = Boolean(adminEmail);

  let verifiedAccount = cookieAccount;
  if (cookieAccount) {
    const { data, error } = await supabase
      .from("user_accounts")
      .select("id, username, display_name")
      .eq("id", cookieAccount.id)
      .maybeSingle();

    if (!error) {
      if (data) {
        verifiedAccount = {
          id: String(data.id),
          username: String(data.username),
          displayName: String(data.display_name),
        };
      } else {
        verifiedAccount = null;
      }
    }
  }

  const effectiveUserId = verifiedAccount?.id ?? (isAdmin ? authUser?.id ?? null : null);
  const username = verifiedAccount?.username ?? null;
  const displayName =
    verifiedAccount?.displayName ?? (isAdmin ? "Admin" : "Student");

  return {
    account: verifiedAccount,
    adminEmail,
    isAdmin,
    effectiveUserId,
    username,
    displayName,
  };
}
