"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbMessage, fail, formObject, ok, zodMessage, type ActionState } from "@/lib/actions";
import { can, getMember } from "@/lib/auth/session";
import { schedulePush } from "@/lib/push/schedule";
import { onboardingStepSchema, onboardingTemplateSchema, uuid } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

// RLS: templates are written by onboarding managers; checklists are created only through
// assign_onboarding() (which checks the permission) and steps can only be ticked by the
// checklist's owner or a manager.

const badId = fail("Invalid id.");
const denied = fail("You don't have permission to manage onboarding.");

async function guard() {
  const member = await getMember();
  return can(member, "manage_onboarding") ? null : denied;
}

function refresh(templateId?: string) {
  revalidatePath("/onboarding", "layout");
  revalidatePath("/admin/onboarding", "layout");
  if (templateId) revalidatePath(`/admin/onboarding/${templateId}`);
}

/** A path inside the app to return to (never an absolute or protocol-relative URL). */
function safeBack(back: string | undefined, fallback: string) {
  return back && back.startsWith("/") && !back.startsWith("//") ? back : fallback;
}

// ---------------------------------------------------------------------------
// Checklists
// ---------------------------------------------------------------------------

/** Tick or untick a step (owner or manager). */
export async function setStepDone(itemId: string, done: boolean): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(itemId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("onboarding_checklist_items")
    .update({ done_at: done ? new Date().toISOString() : null })
    .eq("id", itemId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("You can only tick steps on your own checklist.");
  revalidatePath("/onboarding");
  revalidatePath("/");
  revalidatePath("/admin/people/[id]", "page");
  return ok(done ? "Step done." : "Step reopened.");
}

/** Assign one or more templates (`template_id` checkboxes) to a person, then go back. */
export async function assignTemplates(
  personId: string,
  back: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const blocked = await guard();
  if (blocked) return blocked;
  if (!uuid.safeParse(personId).success) return badId;
  const ids = formData.getAll("template_id").filter((v): v is string => typeof v === "string");
  if (!ids.length) return fail("Pick at least one checklist.");
  if (!ids.every((id) => uuid.safeParse(id).success)) return badId;

  const supabase = await createClient();
  for (const id of ids) {
    const { error } = await supabase.rpc("assign_onboarding", { p_person_id: personId, p_template_id: id });
    if (error) {
      schedulePush();
      refresh();
      return fail(dbMessage(error));
    }
  }
  schedulePush();
  refresh();
  revalidatePath(`/admin/people/${personId}`);
  redirect(safeBack(back, `/admin/people/${personId}`));
}

export async function removeChecklist(checklistId: string, personId: string): Promise<ActionState> {
  const blocked = await guard();
  if (blocked) return blocked;
  if (!uuid.safeParse(checklistId).success || !uuid.safeParse(personId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase.from("onboarding_checklists").delete().eq("id", checklistId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh();
  revalidatePath(`/admin/people/${personId}`);
  return ok("Checklist removed.");
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export async function createTemplate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const blocked = await guard();
  if (blocked) return blocked;
  const parsed = onboardingTemplateSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase.from("onboarding_templates").insert(parsed.data).select("id").single();
  if (error) return fail(dbMessage(error));
  refresh();
  redirect(`/admin/onboarding/${data.id}`);
}

export async function updateTemplate(templateId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const blocked = await guard();
  if (blocked) return blocked;
  const parsed = onboardingTemplateSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(templateId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase.from("onboarding_templates").update(parsed.data).eq("id", templateId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(templateId);
  return ok("Template saved.");
}

export async function deleteTemplate(templateId: string): Promise<ActionState> {
  const blocked = await guard();
  if (blocked) return blocked;
  if (!uuid.safeParse(templateId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase.from("onboarding_templates").delete().eq("id", templateId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh();
  redirect("/admin/onboarding");
}

export async function addStep(templateId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const blocked = await guard();
  if (blocked) return blocked;
  const parsed = onboardingStepSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(templateId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("onboarding_template_items")
    .select("sort_order")
    .eq("template_id", templateId)
    .order("sort_order", { ascending: false })
    .limit(1);
  const { error } = await supabase
    .from("onboarding_template_items")
    .insert({ ...parsed.data, template_id: templateId, sort_order: (last?.[0]?.sort_order ?? -1) + 1 });
  if (error) return fail(dbMessage(error));
  refresh(templateId);
  return ok("Step added.");
}

export async function updateStep(
  templateId: string,
  stepId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const blocked = await guard();
  if (blocked) return blocked;
  const parsed = onboardingStepSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(stepId).success || !uuid.safeParse(templateId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("onboarding_template_items")
    .update(parsed.data)
    .eq("id", stepId)
    .eq("template_id", templateId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(templateId);
  return ok("Step saved.");
}

export async function deleteStep(templateId: string, stepId: string): Promise<ActionState> {
  const blocked = await guard();
  if (blocked) return blocked;
  if (!uuid.safeParse(stepId).success || !uuid.safeParse(templateId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("onboarding_template_items")
    .delete()
    .eq("id", stepId)
    .eq("template_id", templateId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(templateId);
  return ok("Step removed.");
}

/** Swap a step with its neighbour. */
export async function moveStep(templateId: string, stepId: string, direction: "up" | "down"): Promise<ActionState> {
  const blocked = await guard();
  if (blocked) return blocked;
  if (!uuid.safeParse(stepId).success || !uuid.safeParse(templateId).success) return badId;
  const supabase = await createClient();
  const { data: steps, error } = await supabase
    .from("onboarding_template_items")
    .select("id, sort_order")
    .eq("template_id", templateId)
    .order("sort_order")
    .order("created_at");
  if (error) return fail(dbMessage(error));
  const i = steps.findIndex((s) => s.id === stepId);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= steps.length) return ok();
  // Renumber everything so equal sort_orders can't make a swap a no-op.
  const order = steps.map((s) => s.id);
  [order[i], order[j]] = [order[j]!, order[i]!];
  for (const [index, id] of order.entries()) {
    const res = await supabase.from("onboarding_template_items").update({ sort_order: index }).eq("id", id);
    if (res.error) return fail(dbMessage(res.error));
  }
  refresh(templateId);
  return ok("Step moved.");
}

/** "Assign a person" form on a template page. */
export async function assignFromTemplate(templateId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const blocked = await guard();
  if (blocked) return blocked;
  const personId = formData.get("person_id");
  if (!uuid.safeParse(templateId).success || typeof personId !== "string" || !uuid.safeParse(personId).success) {
    return fail("Pick a person.");
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_onboarding", { p_person_id: personId, p_template_id: templateId });
  if (error) return fail(dbMessage(error));
  schedulePush();
  refresh(templateId);
  revalidatePath(`/admin/people/${personId}`);
  return ok("Checklist assigned.");
}
