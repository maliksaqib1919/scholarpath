export const ACCOUNT_ID_COOKIE = "sp_account_id";
export const ACCOUNT_USERNAME_COOKIE = "sp_username";
export const ACCOUNT_NAME_COOKIE = "sp_display_name";
export const LOCAL_ACCOUNT_STORAGE_KEY = "scholarpath_user_account_v1";

export function normalizeUsernameInput(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
}

export function buildUsernameCandidate(displayName: string): string {
  const firstWord = displayName.trim().split(/\s+/)[0] || displayName.trim();
  const base = firstWord
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 14);
  const prefix = base.length >= 2 ? base : "scholar";
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}_${digits}`;
}
