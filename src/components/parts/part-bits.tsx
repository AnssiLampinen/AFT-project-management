import Link from "next/link";
import { CalendarClock, Truck } from "lucide-react";
import { PersonAvatar } from "@/components/person-avatar";
import { formatDate } from "@/lib/dates";
import {
  PART_STATUS_LABEL,
  PART_STATUS_TONE,
  formatEur,
  formatQuantity,
  isPartClosed,
  type PartStatus,
} from "@/lib/parts/meta";
import type { PartListItem } from "@/lib/parts/queries";
import { personName } from "@/lib/people";
import { cn } from "@/lib/utils";

export function PartStatusPill({ status, className }: { status: PartStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap",
        PART_STATUS_TONE[status],
        className,
      )}
    >
      {PART_STATUS_LABEL[status]}
    </span>
  );
}

export function NeededBy({ date, status, today }: { date: string | null; status: PartStatus; today: string }) {
  if (!date) return null;
  const late = !isPartClosed(status) && date < today;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs whitespace-nowrap tabular-nums text-muted-foreground",
        late && "font-medium text-destructive",
      )}
    >
      <CalendarClock aria-hidden="true" className="size-3.5" />
      {late ? "Late · needed " : "Needed "}
      {formatDate(date)}
    </span>
  );
}

/**
 * Estimated arrival of an ordered part. Warns when it is overdue, or when it lands after
 * the date the part is needed by.
 */
export function Arrival({
  expected,
  needed,
  status,
  today,
}: {
  expected: string | null;
  needed?: string | null;
  status: PartStatus;
  today: string;
}) {
  if (!expected || isPartClosed(status)) return null;
  const overdue = expected < today;
  const tooLate = !overdue && !!needed && expected > needed;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs whitespace-nowrap tabular-nums text-muted-foreground",
        overdue && "font-medium text-destructive",
        tooLate && "font-medium text-amber-700 dark:text-amber-400",
      )}
      title={tooLate ? "Arrives after the date it's needed by" : undefined}
    >
      <Truck aria-hidden="true" className="size-3.5" />
      {overdue ? "Overdue · expected " : "Arrives "}
      {formatDate(expected)}
      {tooLate ? " · after needed date" : ""}
    </span>
  );
}

/**
 * Value of an order: the actual total, else the estimate (marked "est."), and what the
 * partner gave when a partner was involved.
 */
function PartValue({
  part: p,
}: {
  part: { actual_total_eur: number | null; estimated_total_eur: number | null; partner_value_eur: number | null };
}) {
  const value = p.actual_total_eur ?? p.estimated_total_eur;
  if (value === null) return null;
  return (
    <span className="flex flex-col items-end text-right leading-tight">
      <span className="text-sm font-medium tabular-nums">
        {p.actual_total_eur === null ? <span className="mr-1 text-xs font-normal text-muted-foreground">est.</span> : null}
        {formatEur(value)}
      </span>
      {p.partner_value_eur ? (
        <span className="text-xs text-muted-foreground tabular-nums">Partner {formatEur(p.partner_value_eur)}</span>
      ) : null}
    </span>
  );
}

/** Compact rows of part requests. */
export function PartList({
  parts,
  today,
  empty = "No part requests.",
}: {
  parts: PartListItem[];
  today: string;
  empty?: string;
}) {
  if (!parts.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y rounded-lg border">
      {parts.map((p) => (
        <li key={p.id} className="[contain-intrinsic-size:auto_4.5rem] [content-visibility:auto]">
          <Link href={`/parts/${p.id}`} className="flex gap-3 px-3 py-3 hover:bg-muted/50">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-medium break-words">
                {p.name}
                {p.quantity !== 1 ? (
                  <span className="ml-1.5 text-sm font-normal text-muted-foreground tabular-nums">
                    × {formatQuantity(p.quantity)}
                  </span>
                ) : null}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <PartStatusPill status={p.status} />
                <NeededBy date={p.needed_by} status={p.status} today={today} />
                <Arrival expected={p.expected_on} needed={p.needed_by} status={p.status} today={today} />
                {p.unit ? (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full bg-muted-foreground"
                      style={p.unit.color ? { backgroundColor: p.unit.color } : undefined}
                    />
                    {p.unit.name}
                  </span>
                ) : null}
                {p.company ? <span className="truncate text-xs text-muted-foreground">{p.company.name}</span> : null}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3 self-center">
              <PartValue part={p} />
              {p.handler ? (
                <span title={`Handler: ${personName(p.handler)}`}>
                  <PersonAvatar person={p.handler} size="sm" />
                  <span className="sr-only">Handler: {personName(p.handler)}</span>
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">No handler</span>
              )}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
