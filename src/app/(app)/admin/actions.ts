"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbMessage, fail, formObject, ok, zodMessage, type ActionState } from "@/lib/actions";
import { can, getMember, type Permission } from "@/lib/auth/session";
import { todayIso } from "@/lib/dates";
import { onboardingRedirect } from "@/lib/onboarding/redirect";
import {
  assignmentSchema,
  endAssignmentSchema,
  newMemberSchema,
  partnerOwnerSchema,
  permissionSchema,
  positionSchema,
  unitSchema,
  uuid,
} from "@/lib/schemas";
import { schedulePush } from "@/lib/push/schedule";
import { createClient } from "@/lib/supabase/server";

// Permission checks here give friendly errors; RLS enforces the same rules in the database.

async function guard(permission: Permission) {
  const member = await getMember();
  if (!can(member, permission)) return { member, denied: fail("You don't have permission to do that.") };
  return { member, denied: null };
}

function refresh() {
  revalidatePath("/", "layout");
}

const badId = fail("Invalid id.");

// ---------------------------------------------------------------------------
// Members and permissions (admin)
// ---------------------------------------------------------------------------

export async function grantPermission(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { denied } = await guard("admin");
  if (denied) return denied;
  const parsed = permissionSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("person_permissions").insert(parsed.data);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok("Permission granted.");
}

export async function revokePermission(personId: string, permission: Permission): Promise<ActionState> {
  const { denied } = await guard("admin");
  if (denied) return denied;
  const parsed = permissionSchema.safeParse({ person_id: personId, permission });
  if (!parsed.success) return badId;

  const supabase = await createClient();
  const { error } = await supabase
    .from("person_permissions")
    .delete()
    .eq("person_id", parsed.data.person_id)
    .eq("permission", parsed.data.permission);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok("Permission revoked.");
}

export async function createMember(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { denied } = await guard("admin");
  if (denied) return denied;
  const parsed = newMemberSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("people").insert(parsed.data);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok("Member added. They are linked automatically on first sign-in.");
}

export async function setMemberRemoved(personId: string, removed: boolean): Promise<ActionState> {
  const { member, denied } = await guard("admin");
  if (denied) return denied;
  if (!uuid.safeParse(personId).success) return badId;
  if (removed && personId === member.person.id) return fail("You can't remove yourself.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("people")
    .update({ removed_at: removed ? new Date().toISOString() : null })
    .eq("id", personId);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok(removed ? "Member removed. Their history is kept." : "Member restored.");
}

/** GDPR erasure: deletes the person and everything linked to them. */
export async function deleteMember(personId: string): Promise<ActionState> {
  const { member, denied } = await guard("admin");
  if (denied) return denied;
  if (!uuid.safeParse(personId).success) return badId;
  if (personId === member.person.id) return fail("You can't delete yourself.");

  const supabase = await createClient();
  const { error } = await supabase.from("people").delete().eq("id", personId);
  if (error) return fail(dbMessage(error));
  refresh();
  redirect("/admin/people");
}

// ---------------------------------------------------------------------------
// Assignments (manage_org; delete is admin only)
// ---------------------------------------------------------------------------

export async function createAssignment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { member, denied } = await guard("manage_org");
  if (denied) return denied;
  const parsed = assignmentSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("assignments").insert(parsed.data);
  if (error) return fail(dbMessage(error));
  schedulePush();
  refresh();
  const next = await onboardingRedirect(
    supabase,
    parsed.data.person_id,
    parsed.data.kind,
    can(member, "manage_onboarding"),
    `/admin/people/${parsed.data.person_id}`,
  );
  if (next) redirect(next);
  return ok("Assigned.");
}

export async function endAssignment(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { denied } = await guard("manage_org");
  if (denied) return denied;
  const parsed = endAssignmentSchema.safeParse({ id, ended_on: formData.get("ended_on") || todayIso() });
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { data: row } = await supabase.from("assignments").select("started_on").eq("id", id).maybeSingle();
  if (row && parsed.data.ended_on < row.started_on) return fail("End date is before the start date.");

  const { error } = await supabase
    .from("assignments")
    .update({ ended_on: parsed.data.ended_on })
    .eq("id", parsed.data.id);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok("Ended. It now shows as experience.");
}

export async function deleteAssignment(id: string): Promise<ActionState> {
  const { denied } = await guard("admin");
  if (denied) return denied;
  if (!uuid.safeParse(id).success) return badId;

  const supabase = await createClient();
  const { error } = await supabase.from("assignments").delete().eq("id", id);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok("Deleted.");
}

// ---------------------------------------------------------------------------
// Units, positions, partner owners (manage_org)
// ---------------------------------------------------------------------------

export async function createUnit(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { denied } = await guard("manage_org");
  if (denied) return denied;
  const parsed = unitSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("units").insert(parsed.data);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok("Unit created.");
}

export async function updateUnit(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { denied } = await guard("manage_org");
  if (denied) return denied;
  const parsed = unitSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(id).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("units").update(parsed.data).eq("id", id);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok("Unit saved.");
}

export async function deleteUnit(id: string): Promise<ActionState> {
  const { denied } = await guard("manage_org");
  if (denied) return denied;
  if (!uuid.safeParse(id).success) return badId;

  const supabase = await createClient();
  const { error } = await supabase.from("units").delete().eq("id", id);
  if (error) {
    return fail(error.code === "23503" ? "Move or delete its sub-units and positions first." : dbMessage(error));
  }
  refresh();
  return ok("Unit deleted.");
}

/**
 * Delete a team together with its positions (the org tree's "Delete team"). Refused while it
 * has sub-units or any position with assignment history; ended assignments are kept as experience.
 */
export async function deleteTeam(id: string): Promise<ActionState> {
  const { denied } = await guard("manage_org");
  if (denied) return denied;
  if (!uuid.safeParse(id).success) return badId;

  const supabase = await createClient();
  const [{ count: subUnits }, { data: positions, error: posError }] = await Promise.all([
    supabase.from("units").select("id", { count: "exact", head: true }).eq("parent_id", id),
    supabase.from("positions").select("id, is_default").eq("unit_id", id),
  ]);
  if (posError) return fail(dbMessage(posError));
  if (subUnits) return fail("Delete its subteams first.");
  const ids = (positions ?? []).map((p) => p.id);
  if (ids.length) {
    const { count: history } = await supabase
      .from("assignments")
      .select("id", { count: "exact", head: true })
      .in("position_id", ids);
    if (history) return fail("Someone holds or has held a position in this team. Past roles are kept as experience, so it can't be deleted.");
  }
  // The default "Member" position goes with the unit (database trigger); delete the others first.
  const others = (positions ?? []).filter((p) => !p.is_default).map((p) => p.id);
  if (others.length) {
    const { error } = await supabase.from("positions").delete().in("id", others);
    if (error) return fail(dbMessage(error));
  }
  const { error } = await supabase.from("units").delete().eq("id", id);
  if (error) {
    return fail(error.code === "23503" ? "Something still refers to this team (e.g. part requests or onboarding templates)." : dbMessage(error));
  }
  refresh();
  return ok("Team deleted.");
}

function positionError(error: { message: string; code?: string }) {
  if (error.code === "23505" && error.message.includes("positions_leads_unit_key")) {
    return "Another position already leads that team.";
  }
  if (error.message.includes("positions_lead_not_own_unit")) {
    return "A position can't lead the unit it belongs to. Put the lead in the parent unit.";
  }
  return dbMessage(error);
}

export async function createPosition(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { denied } = await guard("manage_org");
  if (denied) return denied;
  const parsed = positionSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("positions").insert(parsed.data);
  if (error) return fail(positionError(error));
  refresh();
  return ok("Position created.");
}

export async function updatePosition(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { denied } = await guard("manage_org");
  if (denied) return denied;
  const parsed = positionSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(id).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("positions").update(parsed.data).eq("id", id);
  if (error) return fail(positionError(error));
  refresh();
  return ok("Position saved.");
}

export async function deletePosition(id: string): Promise<ActionState> {
  const { denied } = await guard("manage_org");
  if (denied) return denied;
  if (!uuid.safeParse(id).success) return badId;

  const supabase = await createClient();
  const { error } = await supabase.from("positions").delete().eq("id", id);
  if (error) {
    return fail(
      error.code === "23503"
        ? "This position has assignment history, so it can't be deleted. Keep it, or rename it."
        : dbMessage(error),
    );
  }
  refresh();
  return ok("Position deleted.");
}

export async function addPartnerOwner(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { denied } = await guard("manage_org");
  if (denied) return denied;
  const parsed = partnerOwnerSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("unit_partner_owners").insert(parsed.data);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok("Partner owner added.");
}

export async function removePartnerOwner(id: string): Promise<ActionState> {
  const { denied } = await guard("manage_org");
  if (denied) return denied;
  if (!z.uuid().safeParse(id).success) return badId;

  const supabase = await createClient();
  const { error } = await supabase.from("unit_partner_owners").delete().eq("id", id);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok("Removed.");
}
