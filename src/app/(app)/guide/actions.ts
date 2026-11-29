"use server";

import { revalidatePath } from "next/cache";
import { dbMessage, fail, ok, type ActionState } from "@/lib/actions";
import { getMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

// The member's own row only (RLS on portal_intro).
async function saveIntro(fields: { dismissed_at?: string }): Promise<ActionState | null> {
  const member = await getMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from("portal_intro")
    .upsert({ person_id: member.person.id, ...fields }, { onConflict: "person_id" });
  if (error) return fail(dbMessage(error));
  revalidatePath("/");
  return null;
}

export async function dismissIntro(): Promise<ActionState> {
  return (await saveIntro({ dismissed_at: new Date().toISOString() })) ?? ok("Hidden.");
}
