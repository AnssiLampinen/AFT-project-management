"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbMessage, fail, formObject, ok, zodMessage, type ActionState } from "@/lib/actions";
import { can, getMember } from "@/lib/auth/session";
import { onboardingRedirect } from "@/lib/onboarding/redirect";
import { parseOpenParam } from "@/lib/org/chart";
import { slugify, uniqueSlug } from "@/lib/org/slug";
import { uuid } from "@/lib/schemas";
import { schedulePush } from "@/lib/push/schedule";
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

/** `open` value from the add page when it was opened from the tree view (not a valid slug). */
const FROM_TREE = "~tree";

function backTo(open: string): never {
  if (open === FROM_TREE) redirect("/admin/org?view=tree");
  const chain = parseOpenParam(open).join(",");
  redirect(chain ? `/admin/org?open=${chain}` : "/admin/org");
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
 * Quick-add a "<Team> Member" position (no holder limit) at the end of the team, for people
 * without a specific role. Refused if the team already has one.
 */
export async function addMemberPosition(unitId: string): Promise<ActionState> {
  const member = await getMember();
  if (!can(member, "manage_org")) return denied;
  if (!uuid.safeParse(unitId).success) return fail("Invalid team.");

  const supabase = await createClient();
  const { data: unit, error: unitError } = await supabase.from("units").select("name").eq("id", unitId).maybeSingle();
  if (unitError) return fail(dbMessage(unitError));
  if (!unit) return fail("Team not found.");
  const title = `${unit.name} Member`;
  const { count } = await supabase
    .from("positions")
    .select("id", { count: "exact", head: true })
    .eq("unit_id", unitId)
    .eq("title", title);
  if (count) return fail(`${unit.name} already has a “${title}” position.`);

  const { error } = await supabase
    .from("positions")
    .insert({ unit_id: unitId, title, sort_order: await nextSortOrder(supabase, unitId) });
  if (error) return fail(dbMessage(error));
  revalidatePath("/", "layout");
  return ok(`Added “${title}”.`);
}

type Client = Awaited<ReturnType<typeof createClient>>;
type Result<T> = { ok: true; value: T } | { ok: false; message: string };

/** Insert a team with a slug generated from its name. */
async function insertTeam(
  supabase: Client,
  name: string,
  parentId: string | null,
): Promise<Result<{ id: string; slug: string }>> {
  const { data: existing, error: slugError } = await supabase.from("units").select("slug");
  if (slugError) return { ok: false, message: dbMessage(slugError) };
  const slug = uniqueSlug(slugify(name), new Set(existing.map((u) => u.slug)));
  const { data, error } = await supabase
    .from("units")
    .insert({ name, slug, kind: "team", parent_id: parentId })
    .select("id")
    .single();
  if (error) return { ok: false, message: dbMessage(error) };
  return { ok: true, value: { id: data.id, slug } };
}

/**
 * Insert a subteam under `parentId` (null = top level). The optional lead position goes in
 * `leadHomeId` (the team whose row it shows in) and leads the subteam, so it opens from that card.
 */
async function insertSubteam(
  supabase: Client,
  parentId: string | null,
  leadHomeId: string,
  name: string,
  leadTitle: string | null,
): Promise<Result<string>> {
  const team = await insertTeam(supabase, name, parentId);
  if (!team.ok) return team;
  if (leadTitle) {
    const { error } = await supabase.from("positions").insert({
      unit_id: leadHomeId,
      title: leadTitle,
      is_lead: true,
      max_holders: 1,
      leads_unit_id: team.value.id,
      sort_order: await nextSortOrder(supabase, leadHomeId),
    });
    if (error) return { ok: false, message: `Team created, but the lead position failed: ${dbMessage(error)}` };
  }
  return { ok: true, value: team.value.slug };
}

/**
 * Create the team a lead position leads and link it. A lead on the board gets a top-level
 * team; otherwise the team goes inside the lead's own unit.
 */
async function insertLeadTeam(
  supabase: Client,
  positionId: string,
  name: string,
): Promise<Result<{ id: string; slug: string }>> {
  const { data: position, error: posError } = await supabase
    .from("positions")
    .select("id, leads_unit_id, unit:units!positions_unit_id_fkey(id, kind)")
    .eq("id", positionId)
    .maybeSingle();
  if (posError) return { ok: false, message: dbMessage(posError) };
  if (!position?.unit) return { ok: false, message: "Position not found." };
  if (position.leads_unit_id) return { ok: false, message: "This position already leads a team." };

  const team = await insertTeam(supabase, name, position.unit.kind === "board" ? null : position.unit.id);
  if (!team.ok) return team;
  const { error } = await supabase
    .from("positions")
    .update({ leads_unit_id: team.value.id, is_lead: true })
    .eq("id", positionId);
  if (error) return { ok: false, message: `Team created, but linking it to the position failed: ${dbMessage(error)}` };
  return team;
}

/** Add a subteam from a row's +. `parentId` null makes it a top-level team (board row). */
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
  const result = await insertSubteam(supabase, parentId, leadHomeId, parsed.data.name, parsed.data.lead_title);
  revalidatePath("/", "layout");
  if (!result.ok) return fail(result.message);
  // `open` ends at the row the + was in, so appending the slug opens the new team
  // (from its lead card, or from its team card when it has no lead yet).
  backTo(open === FROM_TREE ? open : [...parseOpenParam(open), result.value].join(","));
}

const teamNameSchema = z.object({ team_name: z.string().trim().min(1, "team name: required").max(100) });

/**
 * From the empty "No team yet" row of a lead position: create its team, optionally with
 * a first position or subteam inside it, then open the new team in the chart.
 */
export async function quickLeadAdd(
  positionId: string,
  open: string,
  what: "team" | "position" | "subteam",
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const member = await getMember();
  if (!can(member, "manage_org")) return denied;
  if (!uuid.safeParse(positionId).success) return fail("Invalid position.");
  const form = formObject(formData);
  const team = teamNameSchema.safeParse(form);
  if (!team.success) return fail(zodMessage(team.error));
  const pos = what === "position" ? quickPositionSchema.safeParse(form) : null;
  const sub = what === "subteam" ? quickSubteamSchema.safeParse(form) : null;
  if (pos && !pos.success) return fail(zodMessage(pos.error));
  if (sub && !sub.success) return fail(zodMessage(sub.error));

  const supabase = await createClient();
  const created = await insertLeadTeam(supabase, positionId, team.data.team_name);
  if (!created.ok) {
    revalidatePath("/", "layout");
    return fail(created.message);
  }
  const chain = [...parseOpenParam(open), created.value.slug];

  if (pos?.success) {
    const { error } = await supabase.from("positions").insert({ ...pos.data, unit_id: created.value.id, sort_order: 0 });
    revalidatePath("/", "layout");
    if (error) return fail(`Team created, but the position failed: ${dbMessage(error)}`);
  }
  if (sub?.success) {
    const result = await insertSubteam(
      supabase,
      created.value.id,
      created.value.id,
      sub.data.name,
      sub.data.lead_title,
    );
    revalidatePath("/", "layout");
    if (!result.ok) return fail(`Team created, but the subteam failed: ${result.message}`);
    chain.push(result.value);
  }
  revalidatePath("/", "layout");
  backTo(open === FROM_TREE ? open : chain.join(","));
}

const quickAssignSchema = z.object({
  person_id: uuid,
  kind: z.enum(["primary", "secondary"]),
  started_on: z.iso.date(),
});

/** Where the admin org chart's assign page may return to: the chart or tree view. */
function safeOrgBack(back: string): string {
  return /^\/admin\/org(\?[A-Za-z0-9=,&-]*)?$/.test(back) ? back : "/admin/org";
}

/** Assign a member to a position from the org chart or tree, then return to the same view. */
export async function quickAssign(
  positionId: string,
  back: string,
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
  schedulePush();
  revalidatePath("/", "layout");
  const target = safeOrgBack(back);
  const next = await onboardingRedirect(
    supabase,
    parsed.data.person_id,
    parsed.data.kind,
    can(member, "manage_onboarding"),
    target,
  );
  redirect(next ?? target);
}
