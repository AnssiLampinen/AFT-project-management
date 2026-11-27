// Dates are stored as YYYY-MM-DD (Postgres date). Format in UTC so server and client agree.
const monthFmt = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Today as YYYY-MM-DD in UTC, matching Postgres current_date on Supabase. */
export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function parts(iso: string) {
  const d = toDate(iso);
  return { year: d.getUTCFullYear(), month: monthFmt.format(d) };
}

/** "Jan–Mar 2027", "Nov 2026–Feb 2027", "Jan 2027", or "Jan 2027–present". */
export function formatMonthRange(startIso: string, endIso: string | null): string {
  const s = parts(startIso);
  if (!endIso) return `${s.month} ${s.year}–present`;
  const e = parts(endIso);
  if (s.year === e.year) {
    return s.month === e.month ? `${s.month} ${s.year}` : `${s.month}–${e.month} ${s.year}`;
  }
  return `${s.month} ${s.year}–${e.month} ${e.year}`;
}

/** "3 Jan 2027" */
export function formatDate(iso: string): string {
  return dateFmt.format(toDate(iso));
}
