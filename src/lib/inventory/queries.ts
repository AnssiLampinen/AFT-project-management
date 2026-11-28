import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { check } from "@/lib/org/queries";
import { descendantUnitIds } from "@/lib/people-filter";
import { ilikePattern } from "@/lib/tasks/meta";
import { isLow, type InventoryFilter } from "./meta";

type Client = SupabaseClient<Database>;

export const ITEM_LIST_SELECT = `id, name, category, location, quantity, uom, min_quantity, unit_id, created_by,
  unit:units(id, name, color)`;

export type InventoryListItem = Awaited<ReturnType<typeof fetchItems>>[number];

/**
 * Items matching the filter, by name. "Low" compares two columns, which PostgREST can't
 * do, so it is applied here (inventories are small).
 */
export async function fetchItems(
  supabase: Client,
  filter: InventoryFilter,
  units: { id: string; parent_id: string | null }[],
) {
  let query = supabase.from("inventory_items").select(ITEM_LIST_SELECT);
  if (filter.unit) query = query.in("unit_id", [...descendantUnitIds(units, filter.unit)]);
  if (filter.category) query = query.eq("category", filter.category);
  if (filter.q) {
    const pattern = ilikePattern(filter.q);
    query = query.or(`name.ilike.${pattern},location.ilike.${pattern},category.ilike.${pattern}`);
  }
  const rows = await query.order("name").limit(1000).then(check);
  return filter.low ? rows.filter(isLow) : rows;
}

/** Categories in use, for the filter and the item form's suggestions. */
export async function fetchCategories(supabase: Client) {
  const rows = await supabase.from("inventory_items").select("category").not("category", "is", null).then(check);
  return [...new Set(rows.flatMap((r) => (r.category ? [r.category] : [])))].sort((a, b) => a.localeCompare(b));
}

/** UI hint mirroring the inventory_items update/delete policies. */
export const canEditItem = (item: { created_by: string | null }, memberId: string, managesParts: boolean) =>
  managesParts || item.created_by === memberId;
