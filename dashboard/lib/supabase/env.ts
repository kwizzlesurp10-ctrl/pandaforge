/**
 * Supabase is optional. It switches on when both public vars are present at build time
 * (NEXT_PUBLIC_* values are inlined into the browser bundle by Next.js).
 * The Vercel ⇄ Supabase integration sets NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY
 * (newer projects: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) — either key name works.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const supabaseEnabled = !!(SUPABASE_URL && SUPABASE_KEY);
export const ARTIFACTS_BUCKET = process.env.NEXT_PUBLIC_PANDAFORGE_BUCKET ?? "artifacts";
