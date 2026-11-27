"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbMessage, fail, formObject, ok, zodMessage, type ActionState } from "@/lib/actions";
import { getMember } from "@/lib/auth/session";
import { milestoneSchema, uuid } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

// RLS: any member can create; only the owner or a task manager can edit/delete.

function refresh(id?: string) {
  revalidatePath("/milestones");
  revalidatePath("/tasks");
  if (id) revalidatePath(`/milestones/${id}`);
}

export async function createMilestone(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { person } = await getMember();
  const parsed = milestoneSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("milestones")
    .insert({ ...parsed.data, owner_id: parsed.data.owner_id ?? person.id })
    .select("id")
    .single();
  if (error) return fail(dbMessage(error));
  refresh();
  redirect(`/milestones/${data.id}`);
}

export async function updateMilestone(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = milestoneSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(id).success) return fail("Invalid id.");
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase.from("milestones").update(parsed.data).eq("id", id).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("Only the milestone owner or a task manager can edit it.");
  refresh(id);
  return ok("Milestone saved.");
}

export async function deleteMilestone(id: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(id).success) return fail("Invalid id.");

  const supabase = await createClient();
  const { data, error } = await supabase.from("milestones").delete().eq("id", id).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("Only the milestone owner or a task manager can delete it.");
  refresh();
  redirect("/milestones");
}
