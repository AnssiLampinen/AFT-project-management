"use server";

import { revalidatePath } from "next/cache";
import { dbMessage, fail, ok, type ActionState } from "@/lib/actions";
import { getMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

// The member's own row only (RLS on portal_intro).
async function saveIntro(fields: { guide_read_at?: string; dismissed_at?: string }): Promise<ActionState | null> {
  const member = await getMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from("portal_intro")
    .upsert({ person_id: member.person.id, ...fields }, { onConflict: "person_id" });
  if (error) return fail(dbMessage(error));
  revalidatePath("/");
  revalidatePath("/guide");
  return null;
}

export async function markGuideRead(): Promise<ActionState> {
  return (await saveIntro({ guide_read_at: new Date().toISOString() })) ?? ok("Marked as read.");
}

export async function dismissIntro(): Promise<ActionState> {
  return (await saveIntro({ dismissed_at: new Date().toISOString() })) ?? ok("Hidden. The guide stays under Team > Portal Guide.");
}
