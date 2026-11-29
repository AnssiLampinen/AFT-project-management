import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * Where to go after assigning a position: the onboarding suggestions page when this was
 * the person's first primary position and the member can assign onboarding, else null.
 */
export async function onboardingRedirect(
  supabase: SupabaseClient<Database>,
  personId: string,
  kind: "primary" | "secondary",
  canAssign: boolean,
  back: string,
): Promise<string | null> {
  if (kind !== "primary" || !canAssign) return null;
  const [{ count: primaries }, { count: checklists }] = await Promise.all([
    supabase.from("assignments").select("id", { count: "exact", head: true }).eq("person_id", personId).eq("kind", "primary"),
    supabase.from("onboarding_checklists").select("id", { count: "exact", head: true }).eq("person_id", personId),
  ]);
  if (primaries !== 1 || (checklists ?? 0) > 0) return null;
  const params = new URLSearchParams({ person: personId, back });
  return `/admin/onboarding/assign?${params.toString()}`;
}
