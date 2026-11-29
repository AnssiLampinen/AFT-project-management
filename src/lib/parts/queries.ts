import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { check } from "@/lib/org/queries";
import { descendantUnitIds } from "@/lib/people-filter";
import { ilikePattern } from "@/lib/tasks/meta";
import { PERSON_COLUMNS } from "@/lib/tasks/queries";
import { CLOSED_PART_STATUSES, type PartFilter } from "./meta";

type Client = SupabaseClient<Database>;

/** Columns for part lists. */
export const PART_LIST_SELECT = `id, name, quantity, status, sourcing_method, needed_by, expected_on,
  estimated_unit_price_eur, actual_unit_price_eur, paid_unit_price_eur,
  estimated_total_eur, actual_total_eur, paid_total_eur, partner_value_eur,
  unit_id, requested_by, handler_id, created_at,
  unit:units(id, name, color),
  company:companies(id, name),
  requester:people!part_requests_requested_by_fkey(${PERSON_COLUMNS}),
  handler:people!part_requests_handler_id_fkey(${PERSON_COLUMNS})`;

export type PartListItem = Awaited<ReturnType<typeof fetchParts>>[number];

/** Part requests matching the filter, needed soonest first (no date last). */
export function fetchParts(
  supabase: Client,
  filter: PartFilter,
  memberId: string,
  units: { id: string; parent_id: string | null }[],
) {
  let query = supabase.from("part_requests").select(PART_LIST_SELECT);
  if (filter.scope === "waiting") query = query.eq("handler_id", memberId);
  else if (filter.scope === "mine") query = query.eq("requested_by", memberId);
  if (filter.handler && filter.scope !== "waiting") query = query.eq("handler_id", filter.handler);
  if (filter.status === "open") query = query.not("status", "in", `(${CLOSED_PART_STATUSES.join(",")})`);
  else if (filter.status !== "all") query = query.eq("status", filter.status);
  if (filter.unit) query = query.in("unit_id", [...descendantUnitIds(units, filter.unit)]);
  if (filter.q) query = query.ilike("name", ilikePattern(filter.q));
  return query
    .order("needed_by", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(500)
    .then(check);
}

export function fetchCompanies(supabase: Client) {
  return supabase.from("companies").select("id, name").order("name").then(check);
}

/** UI hint mirroring can_edit_part_request() (RLS is the real check). */
export function canEditPart(
  part: { requested_by: string | null; handler_id: string | null },
  memberId: string,
  managesParts: boolean,
) {
  return managesParts || part.requested_by === memberId || part.handler_id === memberId;
}

/** UI hint mirroring part_requests_guard_update(): who may change sourcing fields. */
export function canSourcePart(part: { handler_id: string | null }, memberId: string, managesParts: boolean) {
  return managesParts || part.handler_id === memberId;
}

/** Whether the member handles parts for any unit (their default view is "waiting for me"). */
export async function isPartnerOwner(supabase: Client, memberId: string) {
  const { count } = await supabase
    .from("unit_partner_owners")
    .select("id", { count: "exact", head: true })
    .eq("person_id", memberId);
  return (count ?? 0) > 0;
}
