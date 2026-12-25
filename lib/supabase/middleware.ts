import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAdminEmail } from "@/lib/auth/admin";
import {
  ACCOUNT_ID_COOKIE,
  ACCOUNT_USERNAME_COOKIE,
} from "@/lib/auth/session-shared";
import { getSupabaseEnv } from "./env";

function redirectWithCookies(
  url: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(url);
  for (const cookie of sourceResponse.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }
  return redirectResponse;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const { supabaseUrl, supabaseKey } = getSupabaseEnv();

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        if (headers) {
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          );
        }
      },
    },
  });

  const { pathname } = request.nextUrl;

  const accountIdCookie = request.cookies.get(ACCOUNT_ID_COOKIE)?.value?.trim();
  const usernameCookie = request.cookies
    .get(ACCOUNT_USERNAME_COOKIE)
    ?.value?.trim();
  const hasUsernameSession = Boolean(accountIdCookie && usernameCookie);

  // Check Supabase Auth user for Admin route protection & Admin sessions
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isAdmin = Boolean(user && isAdminEmail(user.email));

  // Protect /admin routes (except /admin/login)
  if (pathname === "/admin/login") {
    if (isAdmin) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin";
      url.search = "";
      return redirectWithCookies(url, supabaseResponse);
    }
    return supabaseResponse;
  }

  if (pathname.startsWith("/admin")) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return redirectWithCookies(url, supabaseResponse);
    }
    if (!isAdmin) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return redirectWithCookies(url, supabaseResponse);
    }
    return supabaseResponse;
  }

  const isPublicEntryPath =
    pathname === "/" ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/seed") ||
    pathname.startsWith("/api/admin");

  const hasStudentOrAdminSession = hasUsernameSession || isAdmin;

  if (!hasStudentOrAdminSession && !isPublicEntryPath) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.searchParams.set("next", pathname);
    return redirectWithCookies(url, supabaseResponse);
  }

  if (
    hasStudentOrAdminSession &&
    (pathname.startsWith("/auth") || pathname.startsWith("/login"))
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return redirectWithCookies(url, supabaseResponse);
  }

  return supabaseResponse;
}
