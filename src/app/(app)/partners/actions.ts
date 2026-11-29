"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbMessage, fail, formObject, ok, zodMessage, type ActionState } from "@/lib/actions";
import { can, getMember } from "@/lib/auth/session";
import {
  companyContactSchema,
  companyOwnerSchema,
  companyProfileSchema,
  companySchema,
  contractItemSchema,
  contractSchema,
  interactionSchema,
  newCompanySchema,
  obligationSchema,
  obligationStatusSchema,
  uncontactedCompanySchema,
  uuid,
} from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

// RLS decides who may write: manage_partners for everything, a company's owners for their
// own companies (profile, contacts, log), board members read only. Updates filtered out by
// RLS return no rows, which we report as "no permission".

const badId = fail("Invalid id.");
const denied = fail("You don't have permission to change this partner.");
const duplicateName = "A company with that name already exists.";

function refresh(companyId?: string) {
  revalidatePath("/partners", "layout");
  revalidatePath("/");
  if (companyId) revalidatePath(`/partners/${companyId}`);
}

// ---------------------------------------------------------------------------
// Companies
// ---------------------------------------------------------------------------

export async function createCompany(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const member = await getMember();
  if (!can(member, "manage_partners")) return fail("Only partnership managers can add companies.");
  const parsed = newCompanySchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { status, owner_id, ...company } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.from("companies").insert(company).select("id").single();
  if (error) return fail(error.code === "23505" ? duplicateName : dbMessage(error));
  // The profile row is created by a trigger; set the starting status and owner.
  const p = await supabase.from("company_profiles").update({ status }).eq("company_id", data.id);
  if (p.error) return fail(dbMessage(p.error));
  if (owner_id) {
    const o = await supabase.from("company_owners").insert({ company_id: data.id, person_id: owner_id });
    if (o.error) return fail(dbMessage(o.error));
  }
  refresh();
  redirect(`/partners/${data.id}`);
}

/** Any member may add a company to the uncontacted list (starts as 'prospect'). */
export async function addUncontactedCompany(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = uncontactedCompanySchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("companies").insert(parsed.data);
  if (error) return fail(error.code === "23505" ? duplicateName : dbMessage(error));
  refresh();
  return ok(`${parsed.data.name} added.`);
}

/** Name, links (public) and pipeline fields (private) in one form. */
export async function updateCompany(companyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(companyId).success) return badId;
  const raw = formObject(formData);
  const company = companySchema.safeParse(raw);
  const profile = companyProfileSchema.safeParse(raw);
  if (!company.success) return fail(zodMessage(company.error));
  if (!profile.success) return fail(zodMessage(profile.error));

  const supabase = await createClient();
  const a = await supabase.from("companies").update(company.data).eq("id", companyId).select("id");
  if (a.error) return fail(a.error.code === "23505" ? duplicateName : dbMessage(a.error));
  if (!a.data.length) return denied;
  const b = await supabase.from("company_profiles").update(profile.data).eq("company_id", companyId).select("company_id");
  if (b.error) return fail(dbMessage(b.error));
  if (!b.data.length) return denied;
  refresh(companyId);
  return ok("Partner saved.");
}

export async function deleteCompany(companyId: string): Promise<ActionState> {
  const member = await getMember();
  if (!can(member, "manage_partners")) return denied;
  if (!uuid.safeParse(companyId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase.from("companies").delete().eq("id", companyId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh();
  revalidatePath("/parts");
  redirect("/partners");
}

// ---------------------------------------------------------------------------
// Owners (manage_partners, enforced by RLS)
// ---------------------------------------------------------------------------

export async function addOwner(companyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = companyOwnerSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(companyId).success) return badId;
  if (!parsed.success) return fail("Pick a person.");
  const supabase = await createClient();
  const { error } = await supabase.from("company_owners").insert({ company_id: companyId, person_id: parsed.data.person_id });
  if (error) return fail(error.code === "23505" ? "They already own this partnership." : dbMessage(error));
  refresh(companyId);
  return ok("Owner added.");
}

export async function removeOwner(companyId: string, personId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(personId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("company_owners")
    .delete()
    .eq("company_id", companyId)
    .eq("person_id", personId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(companyId);
  return ok("Owner removed.");
}

// ---------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------

export async function addContact(companyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = companyContactSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(companyId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("company_contacts").insert({ ...parsed.data, company_id: companyId });
  if (error) return fail(dbMessage(error));
  refresh(companyId);
  return ok("Contact added.");
}

export async function updateContact(
  companyId: string,
  contactId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getMember();
  const parsed = companyContactSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(contactId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("company_contacts")
    .update(parsed.data)
    .eq("id", contactId)
    .eq("company_id", companyId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(companyId);
  return ok("Contact saved.");
}

export async function deleteContact(companyId: string, contactId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(contactId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("company_contacts")
    .delete()
    .eq("id", contactId)
    .eq("company_id", companyId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(companyId);
  return ok("Contact removed.");
}

// ---------------------------------------------------------------------------
// Interaction log
// ---------------------------------------------------------------------------

/** Log an email/call/meeting; optionally set the next follow-up date at the same time. */
export async function logInteraction(companyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = interactionSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(companyId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { next_follow_up_on, ...entry } = parsed.data;
  const supabase = await createClient();
  // person_id defaults to the logged-in member in the database (and RLS requires it).
  const { error } = await supabase.from("interactions").insert({ ...entry, company_id: companyId });
  if (error) return fail(dbMessage(error));
  if (next_follow_up_on) {
    const p = await supabase.from("company_profiles").update({ next_follow_up_on }).eq("company_id", companyId);
    if (p.error) return fail(dbMessage(p.error));
  }
  refresh(companyId);
  return ok("Logged.");
}

export async function deleteInteraction(companyId: string, interactionId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(interactionId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("interactions")
    .delete()
    .eq("id", interactionId)
    .eq("company_id", companyId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("Only the author or a partnership manager can remove a log entry.");
  refresh(companyId);
  return ok("Entry removed.");
}

/** Mark the follow-up done (clears the date). */
export async function clearFollowUp(companyId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(companyId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("company_profiles")
    .update({ next_follow_up_on: null })
    .eq("company_id", companyId)
    .select("company_id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(companyId);
  return ok("Follow-up cleared.");
}

// ---------------------------------------------------------------------------
// Contracts (editors)
// ---------------------------------------------------------------------------

export async function addContract(companyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = contractSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(companyId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("contracts").insert({ ...parsed.data, company_id: companyId });
  if (error) return fail(dbMessage(error));
  refresh(companyId);
  return ok("Contract added.");
}

export async function updateContract(
  companyId: string,
  contractId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getMember();
  const parsed = contractSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(contractId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contracts")
    .update(parsed.data)
    .eq("id", contractId)
    .eq("company_id", companyId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(companyId);
  return ok("Contract saved.");
}

export async function deleteContract(companyId: string, contractId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(contractId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contracts")
    .delete()
    .eq("id", contractId)
    .eq("company_id", companyId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(companyId);
  return ok("Contract deleted.");
}

// ---------------------------------------------------------------------------
// In-kind items (editors). The database keeps the contract's in-kind value equal to their sum.
// ---------------------------------------------------------------------------

export async function addContractItem(
  companyId: string,
  contractId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getMember();
  const parsed = contractItemSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(contractId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("contract_items").insert({ ...parsed.data, contract_id: contractId });
  if (error) return fail(dbMessage(error));
  refresh(companyId);
  return ok("Item added.");
}

export async function updateContractItem(
  companyId: string,
  itemId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getMember();
  const parsed = contractItemSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(itemId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase.from("contract_items").update(parsed.data).eq("id", itemId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(companyId);
  return ok("Item saved.");
}

export async function deleteContractItem(companyId: string, itemId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(itemId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase.from("contract_items").delete().eq("id", itemId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(companyId);
  return ok("Item removed.");
}

// ---------------------------------------------------------------------------
// Obligations: editors manage them; the responsible person may change the status
// (obligations_guard in the database).
// ---------------------------------------------------------------------------

export async function addObligation(
  companyId: string,
  contractId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getMember();
  const parsed = obligationSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(contractId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("obligations").insert({ ...parsed.data, contract_id: contractId });
  if (error) return fail(dbMessage(error));
  refresh(companyId);
  return ok("Obligation added.");
}

export async function updateObligation(
  companyId: string,
  obligationId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getMember();
  const parsed = obligationSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(obligationId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase.from("obligations").update(parsed.data).eq("id", obligationId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(companyId);
  return ok("Obligation saved.");
}

/** Done / reopen / cancel. Allowed for editors and the responsible person. */
export async function setObligationStatus(
  companyId: string,
  obligationId: string,
  status: string,
): Promise<ActionState> {
  await getMember();
  const parsed = obligationStatusSchema.safeParse(status);
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(obligationId).success || !parsed.success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("obligations")
    .update({ status: parsed.data })
    .eq("id", obligationId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("Only the responsible person or the partnership owners can update this.");
  refresh(companyId);
  return ok(parsed.data === "done" ? "Marked done." : parsed.data === "todo" ? "Reopened." : "Cancelled.");
}

export async function deleteObligation(companyId: string, obligationId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(companyId).success || !uuid.safeParse(obligationId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase.from("obligations").delete().eq("id", obligationId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(companyId);
  return ok("Obligation removed.");
}
