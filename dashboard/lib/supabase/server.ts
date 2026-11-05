import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL, supabaseEnabled } from "./env";

/** Server client for Route Handlers / Server Components. Null when Supabase isn't configured. */
export async function createClient() {
  if (!supabaseEnabled) return null;
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // called from a Server Component — the proxy refreshes sessions instead
        }
      },
    },
  });
}

/** Verified claims (signature-checked via getClaims) or null. */
export async function getVerifiedUser(): Promise<{ sub: string; email?: string } | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { sub: data.claims.sub as string, email: data.claims.email as string | undefined };
}
