import Link from "next/link";
import { Plus, UserRound, Users } from "lucide-react";
import { CardMenu, type CardMenuItem } from "@/components/org/card-menu";
import { PersonAvatar } from "@/components/person-avatar";
import type { TreeNode } from "@/lib/org/tree-view";
import type { Holder, PositionNode, UnitNode } from "@/lib/org/tree";
import { personName } from "@/lib/people";
import { cn } from "@/lib/utils";

/**
 * The org chart with every team open: each lead above its team, teams side by side.
 * With `manage` (org managers in Admin), every card gets a ⋯ menu to assign, end roles, add
 * positions or subteams and delete, and vacant cards get a + to assign someone.
 */
export function OrgTree({ nodes, me, manage = false }: { nodes: TreeNode[]; me: string; manage?: boolean }) {
  return (
    <div className="p-6">
      <ul className="org-level org-root">
        {nodes.map((n) => (
          <Branch key={n.key} node={n} me={me} manage={manage} />
        ))}
      </ul>
    </div>
  );
}

const assignHref = (positionId: string) => `/admin/org/assign?view=tree&position=${positionId}`;
const addHref = (unit: UnitNode) =>
  `/admin/org/add?view=tree&unit=${unit.unit.id}${unit.unit.kind === "board" ? "&top=1" : ""}`;
const unitLabel = (unit: UnitNode) => (unit.unit.kind === "board" ? "Board" : unit.unit.name);

/** Menu for one card of a position: `holder` is the person on that card, null if vacant. */
function positionMenu(node: TreeNode, p: PositionNode, holder: Holder | null): CardMenuItem[] {
  const title = p.position.title;
  const room = p.position.max_holders === null || p.holders.length < p.position.max_holders;
  const items: CardMenuItem[] = [];
  if (holder) {
    const name = personName(holder.person);
    items.push({
      kind: "action",
      label: `End ${name}'s Role`,
      action: "endAssignment",
      id: holder.assignmentId,
      confirm: `End ${name} as ${title} today? It stays on their profile as experience.`,
    });
  }
  if (!holder || room) items.push({ kind: "link", label: holder ? "Assign Another Person" : "Assign Someone", href: assignHref(p.position.id) });
  items.push({ kind: "separator" }, { kind: "link", label: `New Position in ${unitLabel(node.unit)}`, href: addHref(node.unit) });
  if (node.leads) items.push({ kind: "link", label: `Add to ${node.leads.unit.name}`, href: addHref(node.leads) });
  else if (p.position.is_lead) items.push({ kind: "link", label: "Create Team", href: `/admin/org/add?view=tree&lead=${p.position.id}` });
  const deletes: CardMenuItem[] = [];
  if (!p.position.is_default) {
    deletes.push({
      kind: "action",
      label: "Delete Position",
      action: "deletePosition",
      id: p.position.id,
      confirm: `Delete the position “${title}”? This can't be undone.`,
      destructive: true,
    });
  }
  if (node.leads) deletes.push(teamDelete(node.leads));
  return deletes.length ? [...items, { kind: "separator" }, ...deletes] : items;
}

const teamDelete = (unit: UnitNode): CardMenuItem => ({
  kind: "action",
  label: `Delete Team ${unit.unit.name}`,
  action: "deleteTeam",
  id: unit.unit.id,
  confirm: `Delete the team “${unit.unit.name}” and its positions? This can't be undone.`,
  destructive: true,
});

function Branch({ node, me, manage }: { node: TreeNode; me: string; manage: boolean }) {
  const color = node.unit.unit.color;
  const p = node.position;
  return (
    <li className="org-node">
      {p ? (
        // One card per holder, side by side; a vacant position gets one open card.
        <div className="flex gap-2">
          {(p.holders.length ? p.holders : [null]).map((h) => (
            <PersonCard
              key={h?.assignmentId ?? "open"}
              holder={h}
              title={p.position.title}
              open={p.isOpen}
              me={me}
              color={color}
              assign={manage && !h ? assignHref(p.position.id) : null}
              menu={manage ? positionMenu(node, p, h) : null}
            />
          ))}
          {/* The default "Member" position takes any number of people. */}
          {manage && p.position.is_default && p.holders.length ? (
            <AddCard href={assignHref(p.position.id)} title={p.position.title} />
          ) : null}
        </div>
      ) : (
        <TeamCard
          name={node.unit.unit.name}
          color={color}
          menu={manage ? [{ kind: "link", label: `Add to ${node.unit.unit.name}`, href: addHref(node.unit) }, { kind: "separator" }, teamDelete(node.unit)] : null}
        />
      )}
      {node.children.length ? (
        <ul className="org-level">
          {node.children.map((c) => (
            <Branch key={c.key} node={c} me={me} manage={manage} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

const card = "group relative flex w-32 flex-col items-center gap-2 rounded-xl border bg-card px-2 pt-4 pb-3 text-center shadow-xs";

function PersonCard({
  holder,
  title,
  open,
  me,
  color,
  assign,
  menu,
}: {
  holder: Holder | null;
  title: string;
  open: boolean;
  me: string;
  color: string | null;
  /** On a vacant card for org managers: the avatar becomes a + that assigns someone. */
  assign: string | null;
  menu: CardMenuItem[] | null;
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
        holder && "transition-colors hover:bg-muted has-[a[data-main]:focus-visible]:ring-3 has-[a[data-main]:focus-visible]:ring-ring/50",
      )}
      style={color && !mine ? { borderTopColor: color, borderTopWidth: 4 } : undefined}
    >
      {mine ? (
        <span className="absolute -top-2.5 rounded-full bg-primary px-2 text-xs leading-5 font-semibold text-primary-foreground">
          You
        </span>
      ) : null}
      {menu ? <CardMenu label={`${name}, ${title}`} items={menu} /> : null}
      {holder ? (
        <PersonAvatar person={holder.person} size="lg" className="size-14" />
      ) : assign ? (
        <Link
          href={assign}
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
            data-main=""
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

function TeamCard({ name, color, menu }: { name: string; color: string | null; menu: CardMenuItem[] | null }) {
  return (
    <div className={cn(card, "justify-center")}>
      {menu ? <CardMenu label={`${name} team`} items={menu} /> : null}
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
