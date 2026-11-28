import { describe, expect, it } from "vitest";
import { dueState, ilikePattern, parseTaskFilter, taskFilterQuery, taskProgress } from "./meta";

const U = "3f1c2b4a-1111-4222-8333-444455556666";

describe("taskProgress", () => {
  it("prefers explicit progress", () => {
    expect(taskProgress(40, [{ status: "done" }])).toBe(40);
  });
  it("derives from subtasks, ignoring cancelled", () => {
    expect(taskProgress(null, [{ status: "done" }, { status: "todo" }, { status: "cancelled" }])).toBe(50);
  });
  it("is null without progress or subtasks", () => {
    expect(taskProgress(null, [])).toBeNull();
  });
});

describe("dueState", () => {
  it("classifies due dates", () => {
    expect(dueState("2026-11-26", "todo", "2026-11-27")).toBe("overdue");
    expect(dueState("2026-11-27", "todo", "2026-11-27")).toBe("today");
    expect(dueState("2026-11-30", "todo", "2026-11-27")).toBe("soon");
    expect(dueState("2026-12-10", "todo", "2026-11-27")).toBeNull();
  });
  it("ignores closed tasks", () => {
    expect(dueState("2026-11-01", "done", "2026-11-27")).toBeNull();
  });
});

describe("parseTaskFilter", () => {
  it("has defaults", () => {
    expect(parseTaskFilter({})).toEqual({
      view: "list",
      status: "open",
      unit: null,
      milestone: null,
      assignee: null,
      mine: false,
      q: "",
      month: null,
    });
  });
  it("drops invalid values", () => {
    const f = parseTaskFilter({ view: "x", status: "bogus", unit: "nope", mine: "yes" });
    expect([f.view, f.status, f.unit, f.mine]).toEqual(["list", "open", null, false]);
  });
  it("round-trips through the query string", () => {
    const f = parseTaskFilter({ view: "kanban", status: "blocked", unit: U, mine: "1", q: "brake", month: "2027-01" });
    const qs = new URLSearchParams(taskFilterQuery(f).slice(1));
    expect(parseTaskFilter(Object.fromEntries(qs))).toEqual(f);
  });
  it("omits defaults", () => {
    expect(taskFilterQuery(parseTaskFilter({}))).toBe("");
  });
});

describe("ilikePattern", () => {
  it("escapes wildcards and PostgREST separators", () => {
    expect(ilikePattern("50%_a,b")).toBe("%50\\%\\_a\\,b%");
  });
});
