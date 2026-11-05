"use client";
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL, supabaseEnabled } from "./env";

/** Browser client (singleton inside @supabase/ssr). Null when Supabase isn't configured. */
export function createClient() {
  if (!supabaseEnabled) return null;
  return createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
}
