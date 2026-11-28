import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { supabaseEnv } from "./env";

/**
 * Service-role client: bypasses RLS. Only for server jobs that truly need it
 * (push delivery, cron). Never import this from client components or use it for
 * work a signed-in member does.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") throw new Error("createAdminClient is server-only");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY.");
  return createClient<Database>(supabaseEnv().url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
