import { describe, expect, it } from "vitest";
import {
  buildReport,
  displayHost,
  filterPipeline,
  groupByField,
  parsePipelineFilter,
  pipelineFilterQuery,
  seasonChoices,
  seasonLabel,
  seasonOf,
  seasonRange,
  sortObligations,
} from "./meta";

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
      cols: ["contacted", "negotiating", "partner"],
      owner: null,
      q: "",
    });
    expect(parsePipelineFilter({ scope: "follow-up", status: "partner", view: "board", owner: me, q: " Oy " }, "all")).toEqual({
      view: "board",
      scope: "follow-up",
      status: "partner",
      cols: ["contacted", "negotiating", "partner"],
      owner: me,
      q: "Oy",
    });
  });
  it("board columns: checked ones only, empty selection kept, junk dropped", () => {
    const f = parsePipelineFilter({ view: "board", cols: ["", "prospect", "former", "partner"] }, "all");
    expect(f.cols).toEqual(["prospect", "partner"]);
    expect(pipelineFilterQuery(f)).toBe("?view=board&scope=all&cols=prospect&cols=partner");
    const none = parsePipelineFilter({ view: "board", cols: "" }, "all");
    expect(none.cols).toEqual([]);
    expect(pipelineFilterQuery(none)).toBe("?view=board&scope=all&cols=");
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
    expect(names(base)).toEqual(["Alpha Oy"]);
    expect(names({ ...base, status: "all" })).toEqual(["Alpha Oy", "Beta Ab", "Gamma"]);
    expect(names({ ...base, scope: "mine" })).toEqual(["Alpha Oy"]);
    expect(names({ ...base, scope: "follow-up" })).toEqual(["Alpha Oy"]);
    expect(names({ ...base, status: "all", q: "gam" })).toEqual(["Gamma"]);
    expect(names({ ...base, status: "prospect" })).toEqual(["Gamma"]);
    expect(names({ ...base, view: "board", cols: ["prospect", "partner"] })).toEqual(["Alpha Oy", "Gamma"]);
    expect(names({ ...base, view: "board", cols: [] })).toEqual([]);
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

describe("buildReport", () => {
  const A = { id: "a", name: "Alpha" };
  const B = { id: "b", name: "Beta" };
  const C = { id: "c", name: "Gamma" };
  it("sums signed contracts and parts per tier", () => {
    const r = buildReport(
      [
        { company: A, tier: "silver", status: "signed", cash_value_eur: 1000, in_kind_value_eur: 500 },
        { company: A, tier: "gold", status: "ended", cash_value_eur: 200, in_kind_value_eur: 0 },
        { company: B, tier: "bronze", status: "signed", cash_value_eur: 0, in_kind_value_eur: 300.1 },
        { company: B, tier: "main", status: "sent", cash_value_eur: 9000, in_kind_value_eur: 1000 },
        { company: C, tier: "main", status: "cancelled", cash_value_eur: 5000, in_kind_value_eur: 0 },
      ],
      [
        { company: B, partner_value_eur: 0.2 },
        { company: C, partner_value_eur: 50 },
        { company: null, partner_value_eur: 99 },
        { company: A, partner_value_eur: null },
      ],
    );
    expect(r.groups.map((g) => [g.tier, g.rows.map((x) => x.name), g.total])).toEqual([
      ["gold", ["Alpha"], 1700],
      ["bronze", ["Beta"], 300.3],
      [null, ["Gamma"], 50],
    ]);
    expect(r.totals).toEqual({ cash: 1200, inKind: 800.1, parts: 50.2, total: 2050.3 });
    expect(r.partners).toBe(2);
    expect(r.pending).toBe(10000);
  });
  it("season range", () => expect(seasonRange(2026)).toEqual({ from: "2026-09-01", to: "2027-08-31" }));
});

describe("groupByField", () => {
  it("groups case-insensitively, A–Z, no field last", () => {
    const rows = [
      { name: "Zeta", field: "machining" },
      { name: "Alpha", field: null },
      { name: "Beta", field: "Machining" },
      { name: "Gamma", field: "Electronics" },
      { name: "Delta", field: "  " },
    ];
    expect(groupByField(rows).map((g) => [g.field, g.companies.map((c) => c.name)])).toEqual([
      ["Electronics", ["Gamma"]],
      ["machining", ["Beta", "Zeta"]],
      [null, ["Alpha", "Delta"]],
    ]);
  });
});
