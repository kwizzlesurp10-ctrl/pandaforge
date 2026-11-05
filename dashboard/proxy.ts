import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL, supabaseEnabled } from "./lib/supabase/env";

/**
 * Next.js 16 proxy (formerly middleware). With Supabase on: refreshes the auth session cookie on every
 * request and gates the UI + API behind a signed-in user. With Supabase off: no-op (access-key mode).
 */
export async function proxy(request: NextRequest) {
  if (!supabaseEnabled) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // getClaims() verifies the JWT signature (never trust getSession() on the server)
  const { data } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims?.sub;
  const path = request.nextUrl.pathname;
  const isPublic = path === "/login" || path.startsWith("/auth/") || path === "/api/health";
  if (signedIn || isPublic) return response;

  const carry = (res: NextResponse) => {
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    for (const h of ["cache-control", "expires", "pragma"]) {
      const v = response.headers.get(h);
      if (v) res.headers.set(h, v);
    }
    return res;
  };

  if (path.startsWith("/api/")) {
    // scripts/CI can still use the access-key fallback
    const key = process.env.DASHBOARD_ACCESS_KEY;
    if (key && request.headers.get("x-dashboard-key") === key) return response;
    return carry(NextResponse.json({ ok: false, error: "sign in required" }, { status: 401 }));
  }
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", path);
  return carry(NextResponse.redirect(url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
