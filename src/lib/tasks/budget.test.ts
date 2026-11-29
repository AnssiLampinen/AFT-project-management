import { describe, expect, it } from "vitest";
import { partActualCost, summariseBudget, type BudgetPart, type CostItem, type TimeEntry } from "./budget";

const person = (id: string) => ({ id, full_name: id, display_name: null, avatar_url: null });
const entry = (task_id: string, person_id: string, hours: number): TimeEntry => ({
  id: `${task_id}-${person_id}-${hours}`,
  task_id,
  person_id,
  worked_on: "2026-11-01",
  hours,
  note: null,
  person: person(person_id),
});
const item = (task_id: string, est: number | null, act: number | null): CostItem => ({
  id: `${task_id}-${est}-${act}`,
  task_id,
  name: "x",
  quantity: 1,
  estimated_unit_price_eur: est,
  actual_unit_price_eur: act,
  estimated_total_eur: est,
  actual_total_eur: act,
  notes: null,
});
const part = (
  task_id: string,
  id: string,
  p: Partial<NonNullable<BudgetPart["part"]>> = {},
): BudgetPart => ({
  task_id,
  part: {
    id,
    name: id,
    status: "received",
    sourcing_method: "purchase",
    estimated_total_eur: 10,
    actual_total_eur: 12,
    paid_total_eur: null,
    ...p,
  },
});

describe("partActualCost", () => {
  it("uses the paid price, else nothing for in kind, else the actual value", () => {
    expect(partActualCost(part("t", "a", { paid_total_eur: 5 }).part!)).toBe(5);
    expect(partActualCost(part("t", "a", { sourcing_method: "partner_in_kind" }).part!)).toBe(0);
    expect(partActualCost(part("t", "a").part!)).toBe(12);
  });
});

describe("summariseBudget", () => {
  const input = {
    taskId: "p",
    tasks: [
      { id: "p", estimated_hours: 10 },
      { id: "s", estimated_hours: 4.5 },
    ],
    hours: { own: 2, total: 9.25 },
    entries: [entry("p", "anna", 2), entry("s", "anna", 1.25), entry("s", "ben", 6)],
    items: [item("p", 20, 25), item("s", 5, null)],
    parts: [part("p", "bolts"), part("s", "bolts"), part("s", "plate", { status: "cancelled" })],
  };

  it("rolls subtasks into the total and keeps the task's own values apart", () => {
    const b = summariseBudget(input);
    expect(b.own).toEqual({ estimatedHours: 10, hours: 2, estimatedCost: 30, actualCost: 37 });
    // bolts counted once; the cancelled plate not at all
    expect(b.total).toEqual({ estimatedHours: 14.5, hours: 9.25, estimatedCost: 35, actualCost: 37 });
    expect(b.hasSubtasks).toBe(true);
  });

  it("sums hours per person over the subtree, most first", () => {
    const b = summariseBudget(input);
    expect(b.byPerson.map((r) => [r.personId, r.hours])).toEqual([
      ["ben", 6],
      ["anna", 3.25],
    ]);
  });

  it("lists only the task's own entries and items", () => {
    const b = summariseBudget(input);
    expect(b.entries).toHaveLength(1);
    expect(b.items).toHaveLength(1);
  });
});
