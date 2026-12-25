"use client";

import type { UserAccountSession } from "@/lib/types";
import {
  ACCOUNT_ID_COOKIE,
  ACCOUNT_NAME_COOKIE,
  ACCOUNT_USERNAME_COOKIE,
  LOCAL_ACCOUNT_STORAGE_KEY,
} from "./session-shared";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

function writeCookie(name: string, value: string, maxAge: number): void {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(
    value
  )}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length));
      } catch {
        return trimmed.slice(prefix.length);
      }
    }
  }
  return null;
}

export function saveLocalAccountSession(session: UserAccountSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LOCAL_ACCOUNT_STORAGE_KEY,
      JSON.stringify(session)
    );
  } catch {
    // Ignore storage quota errors
  }
  writeCookie(ACCOUNT_ID_COOKIE, session.id, COOKIE_MAX_AGE);
  writeCookie(ACCOUNT_USERNAME_COOKIE, session.username, COOKIE_MAX_AGE);
  writeCookie(ACCOUNT_NAME_COOKIE, session.displayName, COOKIE_MAX_AGE);
}

export function getLocalAccountSession(): UserAccountSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserAccountSession>;
      if (parsed.id && parsed.username && parsed.displayName) {
        return {
          id: parsed.id,
          username: parsed.username,
          displayName: parsed.displayName,
        };
      }
    }
  } catch {
    // Fallback to cookies below
  }

  const id = readCookie(ACCOUNT_ID_COOKIE);
  const username = readCookie(ACCOUNT_USERNAME_COOKIE);
  const displayName = readCookie(ACCOUNT_NAME_COOKIE);
  if (id && username && displayName) {
    return { id, username, displayName };
  }
  return null;
}

export function syncLocalAccountCookiesIfMissing(): UserAccountSession | null {
  const local = getLocalAccountSession();
  if (!local) return null;
  if (!readCookie(ACCOUNT_ID_COOKIE) || !readCookie(ACCOUNT_USERNAME_COOKIE)) {
    saveLocalAccountSession(local);
  }
  return local;
}

export function clearLocalAccountSession(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(LOCAL_ACCOUNT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  writeCookie(ACCOUNT_ID_COOKIE, "", 0);
  writeCookie(ACCOUNT_USERNAME_COOKIE, "", 0);
  writeCookie(ACCOUNT_NAME_COOKIE, "", 0);
}
