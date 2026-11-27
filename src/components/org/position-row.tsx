import Link from "next/link";
import { PersonAvatar } from "@/components/person-avatar";
import { Badge } from "@/components/ui/badge";
import { personName } from "@/lib/people";
import type { PositionNode } from "@/lib/org/tree";
import { cn } from "@/lib/utils";

export function PositionRow({ node, unitLabel }: { node: PositionNode; unitLabel?: string }) {
  const { position, holders, isOpen } = node;
  const capacity =
    position.max_holders && position.max_holders > 1
      ? `${holders.length}/${position.max_holders}`
      : null;

  return (
    <li
      className={cn(
        "flex flex-col gap-2 rounded-lg border px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between",
        isOpen && "border-dashed border-primary/50 bg-primary/5",
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{position.title}</span>
          {position.is_lead ? <Badge variant="secondary">Lead</Badge> : null}
          {isOpen ? <Badge>Open</Badge> : null}
          {capacity ? (
            <span className="text-xs text-muted-foreground tabular-nums">{capacity}</span>
          ) : null}
        </div>
        {unitLabel ? <p className="text-xs text-muted-foreground">{unitLabel}</p> : null}
      </div>

      {holders.length ? (
        <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
          {holders.map((h) => (
            <li key={h.assignmentId}>
              <Link
                href={`/people/${h.person.id}`}
                className="flex items-center gap-1.5 rounded-md text-sm hover:underline"
              >
                <PersonAvatar person={h.person} size="sm" />
                <span className="truncate">{personName(h.person)}</span>
                {h.kind === "secondary" ? (
                  <span className="text-xs text-muted-foreground">(helping)</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
