// Date math for the kanban, timeline and calendar views. All dates are YYYY-MM-DD
// strings in UTC (Postgres `date`), months are YYYY-MM.

import type { TaskStatus } from "./meta";

/** Kanban columns, left to right. Cancelled tasks are not shown on the board. */
export const KANBAN_COLUMNS: readonly TaskStatus[] = ["todo", "in_progress", "blocked", "review", "done"];

/** Done tasks stay on the board this many days after their last change. */
export const KANBAN_DONE_DAYS = 14;

/** Months shown at once on the timeline. */
export const TIMELINE_MONTHS = 3;

const DAY = 86_400_000;
const toTime = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const toIso = (time: number) => new Date(time).toISOString().slice(0, 10);

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** "2026-11" from a YYYY-MM-DD date. */
export const monthOf = (iso: string) => iso.slice(0, 7);

/** Shift a YYYY-MM month by `n` months. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export function addDays(iso: string, n: number): string {
  return toIso(toTime(iso) + n * DAY);
}

/** Whole days from `a` to `b` (negative when b is earlier). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toTime(b) - toTime(a)) / DAY);
}

const monthFmt = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const shortMonthFmt = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

/** "November 2026" */
export const monthLabel = (month: string) => monthFmt.format(new Date(toTime(`${month}-01`)));
/** "Nov" */
export const shortMonthLabel = (month: string) => shortMonthFmt.format(new Date(toTime(`${month}-01`)));

/**
 * The weeks (Monday first) covering a month, as rows of 7 dates. Days outside the
 * month are included so every row is full.
 */
export function calendarWeeks(month: string): string[][] {
  const first = `${month}-01`;
  const weekday = (new Date(toTime(first)).getUTCDay() + 6) % 7; // Monday = 0
  const last = addDays(`${addMonths(month, 1)}-01`, -1);
  const weeks: string[][] = [];
  for (let day = addDays(first, -weekday); day <= last; ) {
    const week: string[] = [];
    for (let i = 0; i < 7; i++, day = addDays(day, 1)) week.push(day);
    weeks.push(week);
  }
  return weeks;
}

export type TimelineWindow = { start: string; end: string; days: number; months: string[] };

/** `count` whole months starting at `month`. `end` is the last day included. */
export function timelineWindow(month: string, count = TIMELINE_MONTHS): TimelineWindow {
  const start = `${month}-01`;
  const end = addDays(`${addMonths(month, count)}-01`, -1);
  const months = Array.from({ length: count }, (_, i) => addMonths(month, i));
  return { start, end, days: daysBetween(start, end) + 1, months };
}

/** Position of a whole day inside the window, as a percentage of its width. */
export function dayPercent(win: TimelineWindow, iso: string): number {
  return (daysBetween(win.start, iso) / win.days) * 100;
}

export type TimelineBar =
  | {
      kind: "bar";
      left: number;
      width: number;
      /** The task continues before / after the window. */
      clippedStart: boolean;
      clippedEnd: boolean;
    }
  | { kind: "point"; left: number; date: "start" | "due" };

/**
 * Where a task goes on the timeline: a bar from start to due (inclusive), or a point
 * when only one date is set. Null when it has no dates or falls outside the window.
 */
export function timelineBar(
  win: TimelineWindow,
  start: string | null,
  due: string | null,
): TimelineBar | null {
  if (start && due) {
    if (due < win.start || start > win.end) return null;
    const from = start < win.start ? win.start : start;
    const to = due > win.end ? win.end : due;
    return {
      kind: "bar",
      left: dayPercent(win, from),
      width: ((daysBetween(from, to) + 1) / win.days) * 100,
      clippedStart: start < win.start,
      clippedEnd: due > win.end,
    };
  }
  const only = due ?? start;
  if (!only || only < win.start || only > win.end) return null;
  // Centre of the day.
  return { kind: "point", left: dayPercent(win, only) + 50 / win.days, date: due ? "due" : "start" };
}

/** Parse a ?month= value, falling back to the month of `today`. */
export function parseMonth(value: string | null | undefined, today: string): string {
  return value && MONTH_RE.test(value) ? value : monthOf(today);
}

/** Whole months covering every given date (YYYY-MM-DD), at most `max` months. Null without dates. */
export function spanWindow(dates: (string | null | undefined)[], max = 24): TimelineWindow | null {
  const known = dates.filter((d): d is string => !!d).sort();
  if (!known.length) return null;
  const first = monthOf(known[0]!);
  const last = monthOf(known[known.length - 1]!);
  const count = (Number(last.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(last.slice(5)) - Number(first.slice(5)) + 1;
  return timelineWindow(first, Math.min(Math.max(count, 1), max));
}

type DependencyEdge = { task_id: string; depends_on_task_id: string };

/**
 * Every task `id` waits on, directly or through other tasks (upstream), and every task that
 * waits on it (downstream).
 */
export function dependencyChain(edges: DependencyEdge[], id: string) {
  const walk = (from: (e: DependencyEdge) => string, to: (e: DependencyEdge) => string) => {
    const next = new Map<string, string[]>();
    for (const e of edges) next.set(from(e), [...(next.get(from(e)) ?? []), to(e)]);
    const seen = new Set<string>();
    const stack = [id];
    while (stack.length) {
      for (const n of next.get(stack.pop()!) ?? []) {
        if (n !== id && !seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    return seen;
  };
  return {
    upstream: walk((e) => e.task_id, (e) => e.depends_on_task_id),
    downstream: walk((e) => e.depends_on_task_id, (e) => e.task_id),
  };
}
