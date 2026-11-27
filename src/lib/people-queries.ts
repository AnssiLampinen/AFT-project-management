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
