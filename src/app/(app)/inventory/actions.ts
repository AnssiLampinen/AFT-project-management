"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbMessage, fail, formObject, ok, zodMessage, type ActionState } from "@/lib/actions";
import { getMember } from "@/lib/auth/session";
import { RECORD_LABEL, movementFor } from "@/lib/inventory/meta";
import { formatQuantity } from "@/lib/parts/meta";
import { inventoryItemSchema, newInventoryItemSchema, recordMovementSchema, uuid } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

// Writes run as the member. RLS: anyone adds items and records movements as themselves;
// the creator or a parts manager edits/deletes items. Triggers keep `quantity` in sync with
// the movement log and refuse to go below zero.

const badId = fail("Invalid id.");
const denied = fail("Only the item's creator or a parts manager can change it.");

function refresh(itemId?: string, partId?: string | null) {
  revalidatePath("/inventory");
  if (itemId) revalidatePath(`/inventory/${itemId}`);
  if (partId) revalidatePath(`/parts/${partId}`);
}

export async function createItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { person } = await getMember();
  const parsed = newInventoryItemSchema.safeParse(formObject(formData));
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { initial_quantity, ...fields } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inventory_items")
    .insert({ ...fields, created_by: person.id })
    .select("id")
    .single();
  if (error) return fail(dbMessage(error));

  if (initial_quantity) {
    const stock = await supabase.from("inventory_movements").insert({
      item_id: data.id,
      delta: initial_quantity,
      reason: "received",
      person_id: person.id,
      note: fields.part_request_id ? "From a part request" : "Initial stock",
    });
    if (stock.error) {
      refresh(data.id, fields.part_request_id);
      return fail(`Item added, but the starting stock failed: ${dbMessage(stock.error)}`);
    }
  }
  refresh(data.id, fields.part_request_id);
  redirect(`/inventory/${data.id}`);
}

export async function updateItem(itemId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = inventoryItemSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(itemId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase.from("inventory_items").update(parsed.data).eq("id", itemId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(itemId);
  return ok("Item saved.");
}

export async function deleteItem(itemId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(itemId).success) return badId;

  const supabase = await createClient();
  const { data, error } = await supabase.from("inventory_items").delete().eq("id", itemId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh();
  redirect("/inventory");
}

/** Use / borrow / return / add stock / lost / set count. */
export async function recordMovement(itemId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { person } = await getMember();
  const parsed = recordMovementSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(itemId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { action, amount, task_id, note } = parsed.data;
  if (action !== "count" && amount <= 0) return fail("amount: must be more than 0");

  const supabase = await createClient();
  const { data: item, error: itemError } = await supabase
    .from("inventory_items")
    .select("quantity, uom")
    .eq("id", itemId)
    .maybeSingle();
  if (itemError) return fail(dbMessage(itemError));
  if (!item) return badId;

  const movement = movementFor(action, amount, item.quantity);
  if (!movement) return ok("The count is already right.");
  const { error } = await supabase.from("inventory_movements").insert({
    item_id: itemId,
    ...movement,
    person_id: person.id,
    task_id,
    note,
  });
  if (error) return fail(dbMessage(error));
  refresh(itemId);
  return ok(
    action === "count"
      ? `Count set to ${formatQuantity(amount)} ${item.uom}.`
      : `${RECORD_LABEL[action]}: ${formatQuantity(amount)} ${item.uom}.`,
  );
}
