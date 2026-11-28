import { describe, expect, it } from "vitest";
import { seasonChoices, sortObligations, displayHost, filterPipeline, parsePipelineFilter, pipelineFilterQuery, seasonLabel, seasonOf } from "./meta";

describe("seasons", () => {
  it("starts in September", () => {
    expect(seasonOf("2026-09-01")).toBe(2026);
    expect(seasonOf("2026-08-31")).toBe(2025);
    expect(seasonOf("2027-01-15")).toBe(2026);
  });
  it("labels", () => {
    expect(seasonLabel(2026)).toBe("2026–27");
    expect(seasonLabel(2099)).toBe("2099–00");
  });
});

describe("displayHost", () => {
  it("strips www and path", () => expect(displayHost("https://www.example.com/a?b")).toBe("example.com"));
  it("keeps junk as is", () => expect(displayHost("not a url")).toBe("not a url"));
});

describe("pipeline filter", () => {
  const me = "00000000-0000-0000-0000-000000000001";
  it("parses with defaults and rejects junk", () => {
    expect(parsePipelineFilter({ status: "nope", owner: "x", view: "grid" }, "mine")).toEqual({
      view: "list",
      scope: "mine",
      status: "active",
      owner: null,
      q: "",
    });
    expect(parsePipelineFilter({ scope: "follow-up", status: "partner", view: "board", owner: me, q: " Oy " }, "all")).toEqual({
      view: "board",
      scope: "follow-up",
      status: "partner",
      owner: me,
      q: "Oy",
    });
  });
  it("round-trips through the query string", () => {
    const f = parsePipelineFilter({ scope: "all", status: "all", q: "metal" }, "all");
    expect(pipelineFilterQuery(f, { view: "board" })).toBe("?view=board&scope=all&status=all&q=metal");
  });
  it("filters rows", () => {
    const rows = [
      { name: "Alpha Oy", status: "partner" as const, next_follow_up_on: "2026-11-01", owners: [{ id: me }] },
      { name: "Beta Ab", status: "declined" as const, next_follow_up_on: null, owners: [] },
      { name: "Gamma", status: "prospect" as const, next_follow_up_on: "2026-12-24", owners: [] },
    ];
    const base = parsePipelineFilter({}, "all");
    const names = (f: typeof base) => filterPipeline(rows, f, me, "2026-11-28").map((r) => r.name);
    expect(names(base)).toEqual(["Alpha Oy", "Gamma"]);
    expect(names({ ...base, status: "all" })).toEqual(["Alpha Oy", "Beta Ab", "Gamma"]);
    expect(names({ ...base, scope: "mine" })).toEqual(["Alpha Oy"]);
    expect(names({ ...base, scope: "follow-up" })).toEqual(["Alpha Oy"]);
    expect(names({ ...base, q: "gam" })).toEqual(["Gamma"]);
  });
});

describe("obligations", () => {
  it("offers seasons around the current one", () => expect(seasonChoices(2026)).toEqual([2025, 2026, 2027, 2028]));
  it("sorts open by due date, then closed newest first", () => {
    const rows = [
      { id: "done-old", status: "done" as const, due_on: null, done_at: "2026-10-01T00:00:00Z" },
      { id: "undated", status: "todo" as const, due_on: null, done_at: null },
      { id: "late", status: "todo" as const, due_on: "2026-12-20", done_at: null },
      { id: "soon", status: "todo" as const, due_on: "2026-12-01", done_at: null },
      { id: "done-new", status: "done" as const, due_on: null, done_at: "2026-11-01T00:00:00Z" },
    ];
    expect(sortObligations(rows).map((r) => r.id)).toEqual(["soon", "late", "undated", "done-new", "done-old"]);
  });
});
