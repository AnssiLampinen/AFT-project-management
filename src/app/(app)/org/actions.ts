"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbMessage, fail, formObject, zodMessage, type ActionState } from "@/lib/actions";
import { can, getMember } from "@/lib/auth/session";
import { parseOpenParam } from "@/lib/org/chart";
import { slugify, uniqueSlug } from "@/lib/org/slug";
import { uuid } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

// Quick add from the org chart. RLS (manage_org) enforces the same rule in the database.

const denied = fail("You don't have permission to change the org.");

const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on");

const quickPositionSchema = z.object({
  title: z.string().trim().min(1, "required").max(150),
  is_lead: checkbox,
  max_holders: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number().int().min(1).max(1000).nullable()),
});

const quickSubteamSchema = z.object({
  name: z.string().trim().min(1, "required").max(100),
  lead_title: z
    .string()
    .trim()
    .max(150)
    .optional()
    .transform((v) => (v ? v : null)),
});

function backTo(open: string): never {
  const chain = parseOpenParam(open).join(",");
  redirect(chain ? `/org?open=${chain}` : "/org");
}

async function nextSortOrder(supabase: Awaited<ReturnType<typeof createClient>>, unitId: string) {
  const { data } = await supabase
    .from("positions")
    .select("sort_order")
    .eq("unit_id", unitId)
    .order("sort_order", { ascending: false })
    .limit(1);
  return (data?.[0]?.sort_order ?? -1) + 1;
}

/** Add a position to `unitId`, then go back to the chart with the same teams open. */
export async function quickAddPosition(
  unitId: string,
  open: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const member = await getMember();
  if (!can(member, "manage_org")) return denied;
  const parsed = quickPositionSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(unitId).success) return fail("Invalid team.");
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase
    .from("positions")
    .insert({ ...parsed.data, unit_id: unitId, sort_order: await nextSortOrder(supabase, unitId) });
  if (error) return fail(dbMessage(error));
  revalidatePath("/", "layout");
  backTo(open);
}

/**
 * Add a subteam. `parentId` null makes it a top-level team (added from the board row).
 * The optional lead position goes in `leadHomeId` (the team whose row the + was in)
 * and leads the new subteam, so it opens from that card in the chart.
 */
export async function quickAddSubteam(
  parentId: string | null,
  leadHomeId: string,
  open: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const member = await getMember();
  if (!can(member, "manage_org")) return denied;
  const parsed = quickSubteamSchema.safeParse(formObject(formData));
  if ((parentId && !uuid.safeParse(parentId).success) || !uuid.safeParse(leadHomeId).success) {
    return fail("Invalid team.");
  }
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { data: existing, error: slugError } = await supabase.from("units").select("slug");
  if (slugError) return fail(dbMessage(slugError));
  const slug = uniqueSlug(slugify(parsed.data.name), new Set(existing.map((u) => u.slug)));

  const { data: unit, error } = await supabase
    .from("units")
    .insert({ name: parsed.data.name, slug, kind: "team", parent_id: parentId })
    .select("id")
    .single();
  if (error) return fail(dbMessage(error));

  if (parsed.data.lead_title) {
    const { error: posError } = await supabase.from("positions").insert({
      unit_id: leadHomeId,
      title: parsed.data.lead_title,
      is_lead: true,
      max_holders: 1,
      leads_unit_id: unit.id,
      sort_order: await nextSortOrder(supabase, leadHomeId),
    });
    if (posError) {
      revalidatePath("/", "layout");
      return fail(`Team created, but the lead position failed: ${dbMessage(posError)}`);
    }
  }
  revalidatePath("/", "layout");
  // `open` ends at the row the + was in, so appending the slug opens the new team
  // (from its lead card, or from its team card when it has no lead yet).
  backTo([...parseOpenParam(open), slug].join(","));
}

/**
 * Create the team a lead position leads (from the empty "No team yet" row).
 * A lead on the board gets a top-level team; otherwise the team goes inside the lead's unit.
 */
export async function quickCreateLeadTeam(
  positionId: string,
  open: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const member = await getMember();
  if (!can(member, "manage_org")) return denied;
  const parsed = quickSubteamSchema.pick({ name: true }).safeParse(formObject(formData));
  if (!uuid.safeParse(positionId).success) return fail("Invalid position.");
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { data: position, error: posError } = await supabase
    .from("positions")
    .select("id, leads_unit_id, unit:units!positions_unit_id_fkey(id, kind)")
    .eq("id", positionId)
    .maybeSingle();
  if (posError) return fail(dbMessage(posError));
  if (!position?.unit) return fail("Position not found.");
  if (position.leads_unit_id) return fail("This position already leads a team.");

  const { data: existing, error: slugError } = await supabase.from("units").select("slug");
  if (slugError) return fail(dbMessage(slugError));
  const slug = uniqueSlug(slugify(parsed.data.name), new Set(existing.map((u) => u.slug)));

  const { data: unit, error } = await supabase
    .from("units")
    .insert({
      name: parsed.data.name,
      slug,
      kind: "team",
      parent_id: position.unit.kind === "board" ? null : position.unit.id,
    })
    .select("id")
    .single();
  if (error) return fail(dbMessage(error));

  const { error: linkError } = await supabase
    .from("positions")
    .update({ leads_unit_id: unit.id, is_lead: true })
    .eq("id", positionId);
  revalidatePath("/", "layout");
  if (linkError) return fail(`Team created, but linking it to the position failed: ${dbMessage(linkError)}`);
  backTo([...parseOpenParam(open), slug].join(","));
}

const quickAssignSchema = z.object({
  person_id: uuid,
  kind: z.enum(["primary", "secondary"]),
  started_on: z.iso.date(),
});

/** Assign a member to a position from the org chart, then return to the same view. */
export async function quickAssign(
  positionId: string,
  open: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const member = await getMember();
  if (!can(member, "manage_org")) return denied;
  const parsed = quickAssignSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(positionId).success) return fail("Invalid position.");
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("assignments").insert({ ...parsed.data, position_id: positionId });
  if (error) return fail(dbMessage(error));
  revalidatePath("/", "layout");
  backTo(open);
}
