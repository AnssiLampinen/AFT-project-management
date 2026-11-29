import Link from "next/link";
import { PersonAvatar } from "@/components/person-avatar";
import { holds, type TreeBox } from "@/lib/org/tree-view";
import type { PositionNode } from "@/lib/org/tree";
import { personName } from "@/lib/people";
import { cn } from "@/lib/utils";

/** The whole org at once: one box per lead (or team), its team's positions inside, teams below. */
export function OrgTree({ boxes, me }: { boxes: TreeBox[]; me: string }) {
  return (
    <div className="p-6">
      <ul className="org-level org-root">
        {boxes.map((b) => (
          <Branch key={b.key} box={b} me={me} />
        ))}
      </ul>
    </div>
  );
}

function Branch({ box, me }: { box: TreeBox; me: string }) {
  return (
    <li className="org-node">
      <Box box={box} me={me} />
      {box.branches.length ? (
        <ul className="org-level">
          {box.branches.map((b) => (
            <Branch key={b.key} box={b} me={me} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function Box({ box, me }: { box: TreeBox; me: string }) {
  const color = box.unit?.unit.color ?? null;
  const title = box.unit ? (box.unit.unit.kind === "board" ? "Board" : box.unit.unit.name) : `${box.lead?.position.title}'s team`;
  return (
    <section
      aria-label={title}
      className="w-56 overflow-hidden rounded-xl border bg-card text-left shadow-xs"
      style={color ? { borderTopColor: color, borderTopWidth: 4 } : undefined}
    >
      <p className="truncate border-b bg-muted/50 px-3 py-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </p>
      <ul className="divide-y">
        {box.lead ? <PositionLine p={box.lead} me={me} lead /> : null}
        {box.members.map((p) => (
          <PositionLine key={p.position.id} p={p} me={me} />
        ))}
        {!box.lead && !box.members.length ? (
          <li className="px-3 py-2 text-xs text-muted-foreground">No positions yet</li>
        ) : null}
      </ul>
    </section>
  );
}

const SHOWN = 3;

function PositionLine({ p, me, lead = false }: { p: PositionNode; me: string; lead?: boolean }) {
  const mine = holds(p, me);
  // The member's own name is always among those shown.
  const holders = [...p.holders].sort((x, y) => Number(y.person.id === me) - Number(x.person.id === me));
  const shown = holders.slice(0, SHOWN);
  const more = holders.length - shown.length;
  return (
    <li
      data-me={mine ? "" : undefined}
      className={cn("space-y-1 px-3 py-2", lead && "bg-muted/30", mine && "bg-primary/10 ring-2 ring-primary ring-inset")}
    >
      <p className={cn("text-xs leading-4 break-words", lead ? "font-semibold" : "text-muted-foreground")}>
        {p.position.title}
        {mine ? <span className="font-semibold text-primary"> · You</span> : null}
      </p>
      {p.holders.length ? (
        <ul className="space-y-1">
          {shown.map((h) => (
            <li key={h.assignmentId}>
              <Link
                href={`/people/${h.person.id}`}
                draggable={false}
                className="flex items-center gap-2 rounded text-sm hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <PersonAvatar person={h.person} size="sm" />
                <span className={cn("truncate", h.person.id === me && "font-semibold")}>{personName(h.person)}</span>
              </Link>
            </li>
          ))}
          {more > 0 ? <li className="pl-8 text-xs text-muted-foreground tabular-nums">+{more} more</li> : null}
        </ul>
      ) : (
        <p className={cn("text-sm", p.isOpen ? "text-primary" : "text-muted-foreground")}>
          {p.isOpen ? "Open position" : "Nobody yet"}
        </p>
      )}
    </li>
  );
}
