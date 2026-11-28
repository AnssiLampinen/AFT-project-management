// Onboarding helpers: which templates fit a person, and checklist progress.

type Unit = { id: string; parent_id: string | null };
type Template = { unit_id: string | null; position_id: string | null };
type Holding = { unitId: string; positionId: string };

/** The unit and all its ancestors (a unit template also fits members of its subteams). */
export function unitChain(units: readonly Unit[], unitId: string): Set<string> {
  const byId = new Map(units.map((u) => [u.id, u]));
  const chain = new Set<string>();
  for (let u = byId.get(unitId); u && !chain.has(u.id); u = u.parent_id ? byId.get(u.parent_id) : undefined) {
    chain.add(u.id);
  }
  return chain;
}

/**
 * Whether a template fits someone with these positions: team-wide templates fit everyone,
 * unit templates fit anyone in that unit or below it, position templates fit holders.
 */
export function templateFits(template: Template, holdings: readonly Holding[], units: readonly Unit[]): boolean {
  if (template.position_id) return holdings.some((h) => h.positionId === template.position_id);
  if (template.unit_id) return holdings.some((h) => unitChain(units, h.unitId).has(template.unit_id!));
  return true;
}

/** Order for suggestions: everyone first, then unit, then position. */
export function templateRank(template: Template): number {
  return template.position_id ? 2 : template.unit_id ? 1 : 0;
}

export function scopeLabel(template: {
  unit: { name: string } | null;
  position: { title: string } | null;
}): string {
  if (template.position) return template.unit ? `${template.position.title} · ${template.unit.name}` : template.position.title;
  if (template.unit) return template.unit.name;
  return "Everyone";
}

export function checklistProgress(items: readonly { done_at: string | null }[]) {
  const done = items.filter((i) => i.done_at).length;
  return { done, total: items.length, percent: items.length ? Math.round((done / items.length) * 100) : 0 };
}
