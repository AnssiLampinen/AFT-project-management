import { describe, expect, it } from "vitest";
import {
  addMonths,
  calendarWeeks,
  daysBetween,
  dependencyChain,
  monthLabel,
  parseMonth,
  spanWindow,
  timelineBar,
  timelineWindow,
} from "./views";

describe("month math", () => {
  it("shifts months across years", () => {
    expect(addMonths("2026-11", 2)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
  it("counts days", () => {
    expect(daysBetween("2026-11-28", "2026-12-01")).toBe(3);
    expect(daysBetween("2026-12-01", "2026-11-28")).toBe(-3);
  });
  it("labels months", () => {
    expect(monthLabel("2026-11")).toBe("November 2026");
  });
  it("parses ?month with a fallback", () => {
    expect(parseMonth("2027-02", "2026-11-28")).toBe("2027-02");
    expect(parseMonth("2027-13", "2026-11-28")).toBe("2026-11");
    expect(parseMonth(undefined, "2026-11-28")).toBe("2026-11");
  });
});

describe("calendarWeeks", () => {
  it("covers the month in full Monday-first weeks", () => {
    const weeks = calendarWeeks("2026-11"); // 1 Nov 2026 is a Sunday
    expect(weeks[0]?.[0]).toBe("2026-10-26");
    expect(weeks[0]?.[6]).toBe("2026-11-01");
    expect(weeks.at(-1)?.[6]).toBe("2026-12-06");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });
  it("needs no leading days when the month starts on Monday", () => {
    expect(calendarWeeks("2027-02")[0]?.[0]).toBe("2027-02-01");
  });
});

describe("timelineBar", () => {
  const win = timelineWindow("2026-11", 1); // 30 days

  it("places a bar inside the window", () => {
    const bar = timelineBar(win, "2026-11-01", "2026-11-15");
    expect(bar).toEqual({ kind: "bar", left: 0, width: 50, clippedStart: false, clippedEnd: false });
  });
  it("clips bars at the window edges", () => {
    const bar = timelineBar(win, "2026-10-20", "2026-12-10");
    expect(bar).toMatchObject({ kind: "bar", left: 0, width: 100, clippedStart: true, clippedEnd: true });
  });
  it("shows a point for a single date", () => {
    expect(timelineBar(win, null, "2026-11-16")).toMatchObject({ kind: "point", date: "due" });
  });
  it("skips tasks outside the window or without dates", () => {
    expect(timelineBar(win, "2026-12-01", "2026-12-05")).toBeNull();
    expect(timelineBar(win, null, null)).toBeNull();
  });
});

describe("dependency chain", () => {
  // a -> b -> c (c waits on b, b waits on a); d waits on b; e unrelated; x waits on c
  const edges = [
    { task_id: "b", depends_on_task_id: "a" },
    { task_id: "c", depends_on_task_id: "b" },
    { task_id: "d", depends_on_task_id: "b" },
    { task_id: "x", depends_on_task_id: "c" },
    { task_id: "e", depends_on_task_id: "f" },
  ];
  it("follows every step both ways", () => {
    const c = dependencyChain(edges, "b");
    expect([...c.upstream].sort()).toEqual(["a"]);
    expect([...c.downstream].sort()).toEqual(["c", "d", "x"]);
    const a = dependencyChain(edges, "a");
    expect([...a.upstream]).toEqual([]);
    expect([...a.downstream].sort()).toEqual(["b", "c", "d", "x"]);
    expect([...dependencyChain(edges, "x").upstream].sort()).toEqual(["a", "b", "c"]);
  });
});

describe("spanWindow", () => {
  it("covers whole months of all dates", () => {
    const w = spanWindow(["2026-12-10", null, "2026-10-03"])!;
    expect([w.start, w.end, w.months]).toEqual(["2026-10-01", "2026-12-31", ["2026-10", "2026-11", "2026-12"]]);
    expect(spanWindow([null])).toBeNull();
    expect(spanWindow(["2026-01-01", "2030-01-01"], 6)!.months).toHaveLength(6);
  });
});
