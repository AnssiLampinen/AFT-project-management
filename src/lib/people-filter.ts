import type { Holder, Unit } from "@/lib/org/tree";

export type DirectoryPerson = {
  id: string;
  full_name: string;
  display_name: string | null;
  email: string;
  avatar_url: string | null;
};

export type DirectoryFilter = { q?: string; unitId?: string; positionId?: string };

/** Unit ids of the unit and all its descendants. */
export function descendantUnitIds(units: Pick<Unit, "id" | "parent_id">[], rootId: string): Set<string> {
  const ids = new Set([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const u of units) {
      if (u.parent_id && ids.has(u.parent_id) && !ids.has(u.id)) {
        ids.add(u.id);
        added = true;
      }
    }
  }
  return ids;
}

const normalize = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function filterDirectory(
  people: DirectoryPerson[],
  holders: Holder[],
  positionUnit: Map<string, string>,
  units: Pick<Unit, "id" | "parent_id">[],
  filter: DirectoryFilter,
): DirectoryPerson[] {
  const q = filter.q?.trim() ? normalize(filter.q.trim()) : null;
  const unitIds = filter.unitId ? descendantUnitIds(units, filter.unitId) : null;

  let allowedIds: Set<string> | null = null;
  if (unitIds || filter.positionId) {
    allowedIds = new Set(
      holders
        .filter((h) => !filter.positionId || h.positionId === filter.positionId)
        .filter((h) => !unitIds || unitIds.has(positionUnit.get(h.positionId) ?? ""))
        .map((h) => h.person.id),
    );
  }

  return people.filter((p) => {
    if (allowedIds && !allowedIds.has(p.id)) return false;
    if (!q) return true;
    return [p.full_name, p.display_name ?? "", p.email].some((s) => normalize(s).includes(q));
  });
}
