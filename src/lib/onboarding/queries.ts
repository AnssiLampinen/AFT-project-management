import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { check, currentAssignmentFilter } from "@/lib/org/queries";
import { templateFits, templateRank } from "./meta";

type Client = SupabaseClient<Database>;

export const TEMPLATE_SELECT = `id, title, description, unit_id, position_id,
  unit:units!onboarding_templates_unit_id_fkey(id, name),
  position:positions!onboarding_templates_position_id_fkey(id, title),
  items:onboarding_template_items(id)`;

export function fetchTemplates(supabase: Client) {
  return supabase.from("onboarding_templates").select(TEMPLATE_SELECT).order("title").then(check);
}

/** Checklists (with steps) for a person, newest first. RLS: own, or onboarding managers. */
export function fetchChecklists(supabase: Client, personId: string) {
  return supabase
    .from("onboarding_checklists")
    .select(
      `id, title, completed_at, created_at, template_id,
       assigner:people!onboarding_checklists_assigned_by_fkey(id, full_name, display_name),
       items:onboarding_checklist_items(id, title, description, link_url, sort_order, done_at)`,
    )
    .eq("person_id", personId)
    .order("created_at", { ascending: false })
    .order("sort_order", { referencedTable: "onboarding_checklist_items" })
    .then(check);
}

export type Checklist = Awaited<ReturnType<typeof fetchChecklists>>[number];

/**
 * Templates that fit the person's current positions and aren't assigned to them yet,
 * team-wide first.
 */
export async function suggestTemplates(supabase: Client, personId: string) {
  const [templates, assignments, units, assigned] = await Promise.all([
    fetchTemplates(supabase),
    supabase
      .from("assignments")
      .select("position:positions!assignments_position_id_fkey(id, unit_id)")
      .eq("person_id", personId)
      .or(currentAssignmentFilter())
      .then(check),
    supabase.from("units").select("id, parent_id").then(check),
    supabase.from("onboarding_checklists").select("template_id").eq("person_id", personId).then(check),
  ]);
  const holdings = assignments.flatMap((a) => (a.position ? [{ unitId: a.position.unit_id, positionId: a.position.id }] : []));
  const taken = new Set(assigned.map((a) => a.template_id));
  return templates
    .filter((t) => !taken.has(t.id) && templateFits(t, holdings, units))
    .sort((a, b) => templateRank(a) - templateRank(b) || a.title.localeCompare(b.title));
}

/** Positions as picker options: "Battery Lead · Battery". */
export async function fetchPositionOptions(supabase: Client) {
  const rows = await supabase
    .from("positions")
    .select("id, title, unit:units!positions_unit_id_fkey(name)")
    .order("title")
    .then(check);
  return rows
    .map((p) => ({ id: p.id, label: p.unit ? `${p.title} · ${p.unit.name}` : p.title }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
