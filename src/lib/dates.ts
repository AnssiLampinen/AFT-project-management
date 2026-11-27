const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Today as YYYY-MM-DD in UTC, matching Postgres current_date on Supabase. */
export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function parts(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  return { year: y ?? 0, month: MONTHS[(m ?? 1) - 1] ?? "" };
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
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]} ${y}`;
}
