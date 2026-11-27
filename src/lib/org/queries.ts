import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { todayIso } from "@/lib/dates";
import { buildOrgTree, type Holder } from "./tree";

type Client = SupabaseClient<Database>;

/** PostgREST filter: assignment is current (no end date or ends in the future). */
export function currentAssignmentFilter() {
  return `ended_on.is.null,ended_on.gt.${todayIso()}`;
}

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function fetchOrg(supabase: Client) {
  const [units, positions, assignments] = await Promise.all([
    supabase.from("units").select("*").then(check),
    supabase.from("positions").select("*").then(check),
    supabase
      .from("assignments")
      .select(
        "id, kind, started_on, position_id, person:people!assignments_person_id_fkey(id, full_name, display_name, avatar_url, removed_at)",
      )
      .or(currentAssignmentFilter())
      .then(check),
  ]);

  const holders: Holder[] = assignments.flatMap((a) =>
    a.person && !a.person.removed_at
      ? [
          {
            assignmentId: a.id,
            positionId: a.position_id,
            kind: a.kind,
            startedOn: a.started_on,
            person: {
              id: a.person.id,
              full_name: a.person.full_name,
              display_name: a.person.display_name,
              avatar_url: a.person.avatar_url,
            },
          },
        ]
      : [],
  );

  return { units, positions, holders, tree: buildOrgTree(units, positions, holders) };
}

export { check };
