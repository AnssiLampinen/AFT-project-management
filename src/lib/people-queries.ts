import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { todayIso } from "@/lib/dates";
import { check } from "@/lib/org/queries";

type Client = SupabaseClient<Database>;

export type PersonAssignment = {
  id: string;
  kind: Database["public"]["Enums"]["assignment_kind"];
  started_on: string;
  ended_on: string | null;
  position: { id: string; title: string; is_lead: boolean };
  unit: { id: string; name: string; slug: string };
};

/** All assignments of a person, split into current primary, current secondary and experience. */
export async function fetchPersonAssignments(supabase: Client, personId: string) {
  const rows = await supabase
    .from("assignments")
    .select(
      "id, kind, started_on, ended_on, position:positions!assignments_position_id_fkey(id, title, is_lead, unit:units!positions_unit_id_fkey(id, name, slug))",
    )
    .eq("person_id", personId)
    .order("started_on", { ascending: false })
    .then(check);

  const today = todayIso();
  const all: PersonAssignment[] = rows.flatMap((r) =>
    r.position && r.position.unit
      ? [
          {
            id: r.id,
            kind: r.kind,
            started_on: r.started_on,
            ended_on: r.ended_on,
            position: { id: r.position.id, title: r.position.title, is_lead: r.position.is_lead },
            unit: r.position.unit,
          },
        ]
      : [],
  );
  const isCurrent = (a: PersonAssignment) => a.ended_on === null || a.ended_on > today;

  return {
    all,
    primary: all.filter((a) => isCurrent(a) && a.kind === "primary"),
    secondary: all.filter((a) => isCurrent(a) && a.kind === "secondary"),
    experience: all.filter((a) => !isCurrent(a)),
  };
}

/**
 * The team a member belongs to: the top unit below the board above their primary position
 * (a subteam member gets the whole team). Null for board-only members and people without a
 * primary position. Used to start lists on "my team".
 */
export async function fetchMyTeamId(supabase: Client, personId: string): Promise<string | null> {
  return (await fetchMyUnits(supabase, personId)).teamId;
}

/** The unit of a member's primary position and the team above it (see fetchMyTeamId). */
export async function fetchMyUnits(
  supabase: Client,
  personId: string,
): Promise<{ unitId: string | null; teamId: string | null }> {
  const today = todayIso();
  const [assignments, units] = await Promise.all([
    supabase
      .from("assignments")
      .select("started_on, position:positions(unit_id)")
      .eq("person_id", personId)
      .eq("kind", "primary")
      .or(`ended_on.is.null,ended_on.gte.${today}`)
      .order("started_on")
      .limit(1)
      .then(check),
    supabase.from("units").select("id, parent_id, kind").then(check),
  ]);
  const byId = new Map(units.map((u) => [u.id, u]));
  const own = byId.get(assignments[0]?.position?.unit_id ?? "");
  if (!own || own.kind === "board") return { unitId: own?.id ?? null, teamId: null };
  let unit = own;
  for (let i = 0; i < 20; i++) {
    const parent = unit.parent_id ? byId.get(unit.parent_id) : undefined;
    if (!parent || parent.kind === "board") break;
    unit = parent;
  }
  return { unitId: own.id, teamId: unit.id };
}
