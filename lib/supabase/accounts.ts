import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildUsernameCandidate,
  normalizeUsernameInput,
} from "@/lib/auth/session-shared";
import type {
  AccountCvSnapshot,
  AccountProfileData,
  UserAccountSession,
} from "@/lib/types";

function isMissingAccountsTableError(message?: string | null): boolean {
  if (!message) return false;
  return (
    message.includes("user_accounts") &&
    (message.includes("schema cache") ||
      message.includes("does not exist") ||
      message.includes("Could not find the table"))
  );
}

export async function createUsernameAccount(
  supabase: SupabaseClient,
  displayName: string
): Promise<{ account: UserAccountSession | null; error: string | null }> {
  const cleanName = displayName.trim();
  if (cleanName.length < 2) {
    return { account: null, error: "Please enter at least 2 characters for your name." };
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = buildUsernameCandidate(cleanName);

    const { data: existing, error: lookupError } = await supabase
      .from("user_accounts")
      .select("id")
      .eq("username", candidate)
      .maybeSingle();

    if (lookupError) {
      if (isMissingAccountsTableError(lookupError.message)) {
        return {
          account: null,
          error:
            "Account table not initialized yet. Please run supabase/migrations/006_username_accounts.sql in your Supabase SQL Editor.",
        };
      }
      return { account: null, error: lookupError.message };
    }

    if (existing) {
      continue;
    }

    const { data: inserted, error: insertError } = await supabase
      .from("user_accounts")
      .insert({
        username: candidate,
        display_name: cleanName,
        profile_data: {},
      })
      .select("id, username, display_name")
      .single();

    if (!insertError && inserted) {
      return {
        account: {
          id: String(inserted.id),
          username: String(inserted.username),
          displayName: String(inserted.display_name),
        },
        error: null,
      };
    }

    if (insertError?.code === "23505") {
      continue;
    }

    if (isMissingAccountsTableError(insertError?.message)) {
      return {
        account: null,
        error:
          "Account table not initialized yet. Please run supabase/migrations/006_username_accounts.sql in your Supabase SQL Editor.",
      };
    }

    return {
      account: null,
      error: insertError?.message ?? "Could not create your username account.",
    };
  }

  return {
    account: null,
    error: "Could not allocate a unique username right now. Please try again.",
  };
}

export async function findAccountByUsername(
  supabase: SupabaseClient,
  rawUsername: string
): Promise<{
  account: UserAccountSession | null;
  profileData: AccountProfileData;
  error: string | null;
}> {
  const cleanUsername = normalizeUsernameInput(rawUsername);
  if (cleanUsername.length < 3) {
    return {
      account: null,
      profileData: {},
      error: "Please enter a valid permanent username (at least 3 characters).",
    };
  }

  const { data, error } = await supabase
    .from("user_accounts")
    .select("id, username, display_name, profile_data")
    .eq("username", cleanUsername)
    .maybeSingle();

  if (error) {
    if (isMissingAccountsTableError(error.message)) {
      return {
        account: null,
        profileData: {},
        error:
          "Account table not initialized yet. Please run supabase/migrations/006_username_accounts.sql in your Supabase SQL Editor.",
      };
    }
    return { account: null, profileData: {}, error: error.message };
  }

  if (!data) {
    return {
      account: null,
      profileData: {},
      error: `No account found for @${cleanUsername}. Check the spelling or create a new profile.`,
    };
  }

  const profileData =
    typeof data.profile_data === "object" && data.profile_data !== null
      ? (data.profile_data as AccountProfileData)
      : {};

  return {
    account: {
      id: String(data.id),
      username: String(data.username),
      displayName: String(data.display_name),
    },
    profileData,
    error: null,
  };
}

export async function fetchAccountCvData(
  supabase: SupabaseClient,
  accountId: string
): Promise<AccountCvSnapshot | null> {
  const { data, error } = await supabase
    .from("user_accounts")
    .select("profile_data")
    .eq("id", accountId)
    .maybeSingle();

  if (error || !data) return null;
  const pd = data.profile_data as AccountProfileData | null;
  return pd?.cv ?? null;
}

export async function saveAccountCvData(
  supabase: SupabaseClient,
  accountId: string,
  cv: AccountCvSnapshot
): Promise<{ error: string | null }> {
  const { error: rpcErr } = await supabase.rpc("update_account_cv", {
    p_id: accountId,
    p_cv: cv,
  });

  if (!rpcErr) {
    return { error: null };
  }

  const { data: existing } = await supabase
    .from("user_accounts")
    .select("profile_data")
    .eq("id", accountId)
    .maybeSingle();

  if (!existing) {
    return { error: null };
  }

  const currentData =
    typeof existing.profile_data === "object" && existing.profile_data !== null
      ? (existing.profile_data as Record<string, unknown>)
      : {};

  const { error: updateErr } = await supabase
    .from("user_accounts")
    .update({
      profile_data: { ...currentData, cv },
      updated_at: new Date().toISOString(),
    })
    .eq("id", accountId);

  return { error: updateErr ? updateErr.message : null };
}
