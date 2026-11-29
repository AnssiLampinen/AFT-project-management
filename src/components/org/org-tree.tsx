import Link from "next/link";
import { Plus, UserRound, Users } from "lucide-react";
import { PersonAvatar } from "@/components/person-avatar";
import type { TreeNode } from "@/lib/org/tree-view";
import type { Holder } from "@/lib/org/tree";
import { personName } from "@/lib/people";
import { cn } from "@/lib/utils";

type AssignHref = ((positionId: string) => string) | null;

/**
 * The org chart with every team open: each lead above its team, teams side by side.
 * With `assignBase` (org managers in Admin), vacant cards and each team's default position
 * get a + that opens the assign page.
 */
export function OrgTree({ nodes, me, assignBase = null }: { nodes: TreeNode[]; me: string; assignBase?: string | null }) {
  const assignHref: AssignHref = assignBase ? (id) => `${assignBase}${assignBase.includes("?") ? "&" : "?"}position=${id}` : null;
  return (
    <div className="p-6">
      <ul className="org-level org-root">
        {nodes.map((n) => (
          <Branch key={n.key} node={n} me={me} assignHref={assignHref} />
        ))}
      </ul>
    </div>
  );
}

function Branch({ node, me, assignHref }: { node: TreeNode; me: string; assignHref: AssignHref }) {
  const color = node.unit.unit.color;
  const p = node.position;
  const href = p && assignHref ? assignHref(p.position.id) : null;
  return (
    <li className="org-node">
      {node.position ? (
        // One card per holder, side by side; a vacant position gets one open card.
        <div className="flex gap-2">
          {(node.position.holders.length ? node.position.holders : [null]).map((h) => (
            <PersonCard
              key={h?.assignmentId ?? "open"}
              holder={h}
              title={node.position!.position.title}
              open={node.position!.isOpen}
              me={me}
              color={color}
              assignHref={h ? null : href}
            />
          ))}
          {/* The default "Member" position takes any number of people. */}
          {href && p!.position.is_default && p!.holders.length ? <AddCard href={href} title={p!.position.title} /> : null}
        </div>
      ) : (
        <TeamCard name={node.unit.unit.name} color={color} />
      )}
      {node.children.length ? (
        <ul className="org-level">
          {node.children.map((c) => (
            <Branch key={c.key} node={c} me={me} assignHref={assignHref} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

const card = "relative flex w-32 flex-col items-center gap-2 rounded-xl border bg-card px-2 pt-4 pb-3 text-center shadow-xs";

function PersonCard({
  holder,
  title,
  open,
  me,
  color,
  assignHref,
}: {
  holder: Holder | null;
  title: string;
  open: boolean;
  me: string;
  color: string | null;
  /** On a vacant card for org managers: the avatar becomes a + that assigns someone. */
  assignHref: string | null;
}) {
  const mine = holder?.person.id === me;
  const name = holder ? personName(holder.person) : open ? "Open position" : "Nobody yet";
  return (
    <div
      data-me={mine ? "" : undefined}
      className={cn(
        card,
        !holder && "border-dashed border-primary/60 bg-primary/5",
        mine && "border-primary bg-primary/10 ring-2 ring-primary",
        holder && "transition-colors hover:bg-muted has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50",
      )}
      style={color && !mine ? { borderTopColor: color, borderTopWidth: 4 } : undefined}
    >
      {mine ? (
        <span className="absolute -top-2.5 rounded-full bg-primary px-2 text-xs leading-5 font-semibold text-primary-foreground">
          You
        </span>
      ) : null}
      {holder ? (
        <PersonAvatar person={holder.person} size="lg" className="size-14" />
      ) : assignHref ? (
        <Link
          href={assignHref}
          draggable={false}
          aria-label={`Assign someone as ${title}`}
          title="Assign someone"
          className="flex size-14 items-center justify-center rounded-full border-2 border-dashed border-primary/60 bg-background text-primary transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <Plus aria-hidden="true" className="size-6" />
        </Link>
      ) : (
        <span
          aria-hidden="true"
          className="flex size-14 items-center justify-center rounded-full border-2 border-dashed border-primary/50 text-primary"
        >
          <UserRound className="size-6" />
        </span>
      )}
      <span className="line-clamp-2 text-sm leading-5 font-semibold break-words">
        {holder ? (
          <Link
            href={`/people/${holder.person.id}`}
            draggable={false}
            className="outline-none after:absolute after:inset-0 after:rounded-xl"
          >
            {name}
          </Link>
        ) : (
          name
        )}
      </span>
      <span className="line-clamp-3 text-xs leading-4 break-words text-muted-foreground">{title}</span>
    </div>
  );
}

function TeamCard({ name, color }: { name: string; color: string | null }) {
  return (
    <div className={cn(card, "justify-center")}>
      <span
        aria-hidden="true"
        className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground"
        style={color ? { backgroundColor: color, color: "white" } : undefined}
      >
        <Users className="size-6" />
      </span>
      <span className="line-clamp-2 text-sm leading-5 font-semibold break-words">{name}</span>
      <span className="text-xs text-muted-foreground">Team</span>
    </div>
  );
}

function AddCard({ href, title }: { href: string; title: string }) {
  return (
    <Link
      href={href}
      draggable={false}
      aria-label={`Add someone as ${title}`}
      title={`Add someone as ${title}`}
      className="flex w-14 items-center justify-center self-stretch rounded-xl border border-dashed border-muted-foreground/50 text-muted-foreground transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <Plus aria-hidden="true" className="size-5" />
    </Link>
  );
}
