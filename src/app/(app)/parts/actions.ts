"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbMessage, fail, formObject, ok, zodMessage, type ActionState } from "@/lib/actions";
import { getMember } from "@/lib/auth/session";
import {
  linkSchema,
  newPartRequestSchema,
  partRequestSchema,
  partSourcingSchema,
  partSupplierDetailsSchema,
  partSupplierSchema,
  optionalDate,
  partStatusSchema,
  partTaskSchema,
  taskPartSchema,
  uuid,
} from "@/lib/schemas";
import { schedulePush } from "@/lib/push/schedule";
import { createClient } from "@/lib/supabase/server";

// All writes run as the member. RLS (can_edit_part_request, can_edit_task) and the
// part_requests_guard_update trigger decide what is allowed; an update RLS filters out
// returns no rows, so we check the count.

const badId = fail("Invalid id.");
const denied = fail("You can't edit this part request. Only its requester, handler and parts managers can.");

function refresh(partId?: string, taskId?: string) {
  schedulePush();
  revalidatePath("/parts");
  revalidatePath("/");
  if (partId) revalidatePath(`/parts/${partId}`);
  if (taskId) revalidatePath(`/tasks/${taskId}`);
}

export async function createPart(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { person } = await getMember();
  const parsed = newPartRequestSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { task_id, ...fields } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("part_requests")
    .insert({ ...fields, requested_by: person.id })
    .select("id")
    .single();
  if (error) return fail(dbMessage(error));

  if (task_id) {
    const link = await supabase.from("task_parts").insert({ task_id, part_request_id: data.id });
    if (link.error) {
      refresh(data.id);
      return fail(`Part requested, but linking it to the task failed: ${dbMessage(link.error)}`);
    }
  }
  refresh(data.id, task_id ?? undefined);
  redirect(`/parts/${data.id}`);
}

export async function updatePart(partId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = partRequestSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(partId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase.from("part_requests").update(parsed.data).eq("id", partId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(partId);
  return ok("Part request saved.");
}

/** Handler / parts manager: status, sourcing method, handler, company, actual value. */
export async function updateSourcing(partId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = partSourcingSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(partId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { new_company, ...fields } = parsed.data;

  const supabase = await createClient();
  if (new_company) {
    const company = await ensureCompany(supabase, new_company);
    if ("error" in company) return fail(company.error);
    fields.company_id = company.id;
  }

  const { data, error } = await supabase.from("part_requests").update(fields).eq("id", partId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(partId);
  return ok("Sourcing saved.");
}

/** Find a company by name (names are unique ignoring case) or create it. */
async function ensureCompany(
  supabase: Awaited<ReturnType<typeof createClient>>,
  name: string,
): Promise<{ id: string } | { error: string }> {
  const created = await supabase.from("companies").insert({ name }).select("id").single();
  if (!created.error) return { id: created.data.id };
  if (created.error.code === "23505") {
    const existing = await supabase.from("companies").select("id").ilike("name", name).limit(1);
    if (existing.data?.[0]) return { id: existing.data[0].id };
  }
  return { error: `Could not add the company: ${dbMessage(created.error)}` };
}

// ---------------------------------------------------------------------------
// Candidate suppliers: requester, handler and parts managers add or remove them;
// the handler / a parts manager picks the current one.
// ---------------------------------------------------------------------------

export async function addSupplier(partId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = partSupplierSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(partId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { new_company, company_id, ...fields } = parsed.data;

  const supabase = await createClient();
  let companyId = company_id;
  if (new_company) {
    const company = await ensureCompany(supabase, new_company);
    if ("error" in company) return fail(company.error);
    companyId = company.id;
  }
  const { error } = await supabase
    .from("part_suppliers")
    .insert({ ...fields, part_request_id: partId, company_id: companyId! });
  if (error) return fail(error.code === "23505" ? "That company is already on the list." : dbMessage(error));
  refresh(partId);
  return ok("Supplier added.");
}

export async function updateSupplier(
  partId: string,
  supplierId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getMember();
  const parsed = partSupplierDetailsSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(partId).success || !uuid.safeParse(supplierId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("part_suppliers")
    .update(parsed.data)
    .eq("id", supplierId)
    .eq("part_request_id", partId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(partId);
  return ok("Supplier saved.");
}

export async function removeSupplier(partId: string, supplierId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(partId).success || !uuid.safeParse(supplierId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("part_suppliers")
    .delete()
    .eq("id", supplierId)
    .eq("part_request_id", partId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(partId);
  return ok("Supplier removed.");
}

/** Make a candidate the current supplier (handler / parts manager, enforced by the guard). */
export async function setCurrentSupplier(partId: string, companyId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(partId).success || !uuid.safeParse(companyId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("part_requests")
    .update({ company_id: companyId })
    .eq("id", partId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(partId);
  return ok("Current supplier changed.");
}

/** One-click move to the next status (handler / parts manager). */
/** Quick status step. "Ordered" may come with an expected arrival date from the form. */
export async function setPartStatus(
  partId: string,
  status: string,
  _prev?: ActionState,
  formData?: FormData,
): Promise<ActionState> {
  await getMember();
  const parsed = partStatusSchema.safeParse(status);
  if (!uuid.safeParse(partId).success || !parsed.success) return badId;
  const expected = optionalDate.safeParse(formData?.get("expected_on") ?? undefined);
  if (!expected.success) return fail("Use a valid expected arrival date.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("part_requests")
    .update(parsed.data === "ordered" && expected.data ? { status: parsed.data, expected_on: expected.data } : { status: parsed.data })
    .eq("id", partId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(partId);
  return ok("Status updated.");
}

export async function deletePart(partId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(partId).success) return badId;

  const supabase = await createClient();
  const { data, error } = await supabase.from("part_requests").delete().eq("id", partId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) {
    return fail("Only a parts manager, or the requester before sourcing starts, can delete a request.");
  }
  refresh();
  redirect("/parts");
}

export async function addPartLink(partId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = linkSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(partId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("part_links").insert({ ...parsed.data, part_request_id: partId });
  if (error) return fail(error.code === "42501" ? denied.message! : dbMessage(error));
  refresh(partId);
  return ok("Link added.");
}

export async function removePartLink(partId: string, linkId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(partId).success || !uuid.safeParse(linkId).success) return badId;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("part_links")
    .delete()
    .eq("id", linkId)
    .eq("part_request_id", partId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(partId);
  return ok("Link removed.");
}

const linkDenied = fail("You can link parts to tasks you can edit, or to part requests you can edit.");

/** From a part request: link it to a task. */
export async function linkTask(partId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = partTaskSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(partId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("task_parts").insert({ part_request_id: partId, task_id: parsed.data.task_id });
  if (error) return error.code === "42501" ? linkDenied : fail(dbMessage(error));
  refresh(partId, parsed.data.task_id);
  return ok("Task linked.");
}

/** From a task: link an existing part request. */
export async function linkPart(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = taskPartSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(taskId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("task_parts").insert({ task_id: taskId, part_request_id: parsed.data.part_request_id });
  if (error) return error.code === "42501" ? linkDenied : fail(dbMessage(error));
  refresh(parsed.data.part_request_id, taskId);
  return ok("Part linked.");
}

/** Remove a task ↔ part link (from either page). */
export async function unlinkTaskPart(linkId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(linkId).success) return badId;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("task_parts")
    .delete()
    .eq("id", linkId)
    .select("task_id, part_request_id");
  if (error) return fail(dbMessage(error));
  const row = data[0];
  if (!row) return linkDenied;
  refresh(row.part_request_id, row.task_id);
  return ok("Link removed.");
}
