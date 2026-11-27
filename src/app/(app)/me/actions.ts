"use server";

import { revalidatePath } from "next/cache";
import { dbMessage, fail, formObject, ok, zodMessage, type ActionState } from "@/lib/actions";
import { getMember } from "@/lib/auth/session";
import { contactFieldSchema, profileSchema, uuid } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

// All writes go through the user's session: RLS restricts them to the member's own rows.

function revalidateMe(personId: string) {
  revalidatePath("/me");
  revalidatePath(`/people/${personId}`);
}

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { person } = await getMember();
  const parsed = profileSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("people").update(parsed.data).eq("id", person.id);
  if (error) return fail(dbMessage(error));

  revalidateMe(person.id);
  revalidatePath("/", "layout");
  return ok("Profile saved.");
}

export async function addContactField(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { person } = await getMember();
  const parsed = contactFieldSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase
    .from("person_contact_fields")
    .insert({ ...parsed.data, person_id: person.id });
  if (error) return fail(dbMessage(error));

  revalidateMe(person.id);
  return ok("Added.");
}

export async function updateContactField(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { person } = await getMember();
  const parsed = contactFieldSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(id).success || !parsed.success) {
    return fail(parsed.success ? "Invalid field." : zodMessage(parsed.error));
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("person_contact_fields")
    .update(parsed.data)
    .eq("id", id)
    .eq("person_id", person.id);
  if (error) return fail(dbMessage(error));

  revalidateMe(person.id);
  return ok("Saved.");
}

export async function deleteContactField(id: string): Promise<ActionState> {
  const { person } = await getMember();
  if (!uuid.safeParse(id).success) return fail("Invalid field.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("person_contact_fields")
    .delete()
    .eq("id", id)
    .eq("person_id", person.id);
  if (error) return fail(dbMessage(error));

  revalidateMe(person.id);
  return ok("Deleted.");
}
