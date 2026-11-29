import Link from "next/link";
import { ChevronDown, Plus, UserRound, Users } from "lucide-react";
import { PersonAvatar } from "@/components/person-avatar";
import { cardSlug, toggleHref, type ChartCard, type ChartRow } from "@/lib/org/chart";
import type { Holder, UnitNode } from "@/lib/org/tree";
import { personName } from "@/lib/people";
import { cn } from "@/lib/utils";
import { teamEdge } from "@/components/org/team-edge";

/**
 * Board on top, always visible. Each hierarchy level is one horizontal row of person cards.
 * Clicking a lead's card opens the team it leads as the next row. State lives in the URL
 * (?open=...), so it works without client JS and can be linked to.
 */
export function OrgChart({
  rows,
  manage = null,
  base = "/org",
}: {
  rows: ChartRow[];
  /** Page the chart lives on, for its open/close links. */
  base?: string;
  /** Set for members who can change the org: shows a + at the end of each row. */
  manage?: { boardUnitId: string | null } | null;
}) {
  // Current view, so the assign page can return to it.
  const openChain = rows.flatMap((r) => (r.openSlug ? [r.openSlug] : [])).join(",");
  const assignHref = (positionId: string) => {
    const params = new URLSearchParams({ position: positionId });
    if (openChain) params.set("open", openChain);
    return `/admin/org/assign?${params.toString()}`;
  };
  return (
    <div className="space-y-4">
      {rows.map((row, level) => (
        <section
          key={row.unit?.unit.id ?? (row.pending ? `pending-${row.ledBy?.position.id}` : "board")}
          aria-labelledby={`org-row-${level}`}
          className={cn("rounded-xl", level > 0 && "border-t bg-muted/30 pt-3")}
        >
          <div className="mb-3 flex flex-wrap items-baseline justify-center gap-x-2 px-3 text-center">
            <h2 id={`org-row-${level}`} className="text-lg font-semibold text-balance">
              {row.unit ? row.unit.unit.name : row.pending ? `${row.ledBy?.position.title}'s team` : "Board"}
            </h2>
            {row.ledBy?.holders.length ? (
              <p className="text-sm text-muted-foreground">
                led by{" "}
                {row.ledBy.holders.map((h, i) => (
                  <span key={h.assignmentId}>
                    {i > 0 ? ", " : null}
                    <Link href={`/people/${h.person.id}`} className="underline-offset-4 hover:underline">
                      {personName(h.person)}
                    </Link>
                  </span>
                ))}
              </p>
            ) : null}
          </div>

          <Row>
            {row.cards.flatMap((card) => {
              const slug = cardSlug(card);
              const href = slug ? toggleHref(rows, level, slug, base) : null;
              const open = Boolean(slug && row.openSlug === slug);
              const people: (Holder | null)[] = card.holders.length ? card.holders : [null];
              return people.map((holder) => (
                <li key={`${card.position.id}-${holder?.assignmentId ?? "open"}`} className="snap-start">
                  <PersonCard
                    card={card}
                    holder={holder}
                    href={href}
                    open={open}
                    color={row.color}
                    assignHref={manage && !holder ? assignHref(card.position.id) : null}
                  />
                </li>
              ));
            })}
            {row.unledUnits.map((unit) => (
              <li key={unit.unit.id} className="snap-start">
                <TeamCard
                  unit={unit}
                  href={toggleHref(rows, level, unit.unit.slug, base)}
                  open={row.openSlug === unit.unit.slug}
                />
              </li>
            ))}
            {manage && row.pending && row.ledBy ? (
              <AddButton
                rows={rows}
                level={level}
                leadPositionId={row.ledBy.position.id}
                name={`${row.ledBy.position.title}'s team`}
              />
            ) : manage ? (
              <AddButton
                rows={rows}
                level={level}
                unitId={row.unit?.unit.id ?? manage.boardUnitId}
                name={row.unit?.unit.name ?? "Board"}
              />
            ) : null}
          </Row>

          {row.pending ? (
            <p className="pb-4 text-center text-sm text-muted-foreground">
              No team yet.{manage ? " Use + to add positions or subteams." : null}
            </p>
          ) : row.cards.length === 0 && row.unledUnits.length === 0 && !manage ? (
            <p className="pb-4 text-center text-sm text-muted-foreground">No positions yet.</p>
          ) : null}
        </section>
      ))}
    </div>
  );
}

/** One level: a single line, centered when it fits, horizontally scrollable when it doesn't. */
function Row({ children }: { children: React.ReactNode }) {
  return (
    <div className="snap-x overflow-x-auto overscroll-x-contain pb-3">
      <ul className="mx-auto flex w-max gap-2 px-2 sm:gap-3">{children}</ul>
    </div>
  );
}

const cardBase =
  "relative flex h-full min-h-56 w-28 flex-col items-center gap-2 rounded-xl border bg-card px-2 pt-4 pb-3 text-center shadow-xs sm:w-32";
const interactive =
  "transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

function PersonCard({
  card,
  holder,
  href,
  open,
  color,
  assignHref,
}: {
  card: ChartCard;
  holder: Holder | null;
  href: string | null;
  open: boolean;
  /** The team's colour, shown along the card's top edge. */
  color: string | null;
  /** For org managers on a vacant card: the avatar becomes a + that assigns someone. */
  assignHref: string | null;
}) {
  const vacant = holder === null;
  const name = holder ? personName(holder.person) : "Open position";
  // Lead cards toggle their team; other filled cards open the person's profile.
  const mainHref = href ?? (holder ? `/people/${holder.person.id}` : null);

  return (
    <div
      className={cn(
        cardBase,
        vacant && "border-dashed border-primary/60 bg-primary/5",
        open && "border-primary ring-2 ring-primary/30",
        mainHref && "transition-colors hover:bg-muted has-[a[data-main]:focus-visible]:ring-3 has-[a[data-main]:focus-visible]:ring-ring/50",
      )}
      style={teamEdge(color)}
    >
      {holder ? (
        <PersonAvatar person={holder.person} size="lg" className="size-16" />
      ) : assignHref ? (
        // Sits above the card's stretched link so both stay clickable.
        <Link
          href={assignHref}
          aria-label={`Assign someone as ${card.position.title}`}
          title="Assign someone"
          className="relative z-10 flex size-16 items-center justify-center rounded-full border-2 border-dashed border-primary/60 bg-background text-primary transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <Plus aria-hidden="true" className="size-7" />
        </Link>
      ) : (
        <span
          aria-hidden="true"
          className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-primary/50 text-primary"
        >
          <UserRound className="size-6" />
        </span>
      )}
      <span className="line-clamp-2 min-h-10 text-sm leading-5 font-semibold break-words">
        {mainHref ? (
          <Link
            href={mainHref}
            data-main=""
            scroll={href ? false : undefined}
            aria-expanded={href ? open : undefined}
            aria-label={
              href
                ? `${name}, ${card.position.title}. ${open ? "Hide" : "Show"} ${card.leads?.unit.name ?? "team"}`
                : undefined
            }
            className="outline-none after:absolute after:inset-0 after:rounded-xl"
          >
            {name}
          </Link>
        ) : (
          name
        )}
      </span>
      <span className="line-clamp-3 text-xs leading-4 break-words text-muted-foreground">
        {card.position.title}
        {holder?.kind === "secondary" ? " (helping)" : null}
      </span>
      {card.leads || card.position.is_lead ? (
        <span
          className={cn(
            "mt-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
            open ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          <Users aria-hidden="true" className="size-3" />
          <span className="max-w-16 truncate">{card.leads?.unit.name ?? "Team"}</span>
          <ChevronDown aria-hidden="true" className={cn("size-3", open && "rotate-180")} />
        </span>
      ) : null}
    </div>
  );
}

/** Small + at the end of a row: add a position or subteam to the team this row shows. */
function AddButton({
  rows,
  level,
  unitId = null,
  leadPositionId = null,
  name,
}: {
  rows: ChartRow[];
  level: number;
  unitId?: string | null;
  /** For a pending row: create the team this lead position will lead. */
  leadPositionId?: string | null;
  name: string;
}) {
  if (!unitId && !leadPositionId) return null;
  // Open chain up to this row; pending rows aren't real units and are left out.
  const open = rows
    .slice(1, level + 1)
    .flatMap((r) => (r.unit ? [r.unit.unit.slug] : []))
    .join(",");
  const params = new URLSearchParams(leadPositionId ? { lead: leadPositionId } : { unit: unitId! });
  if (level === 0 && !leadPositionId) params.set("top", "1");
  if (open) params.set("open", open);
  return (
    <li className="flex snap-start items-center">
      <Link
        href={`/admin/org/add?${params.toString()}`}
        aria-label={`Add position or subteam to ${name}`}
        title={`Add to ${name}`}
        className="flex size-10 items-center justify-center rounded-full border border-dashed border-muted-foreground/50 text-muted-foreground transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <Plus aria-hidden="true" className="size-5" />
      </Link>
    </li>
  );
}

function TeamCard({ unit, href, open }: { unit: UnitNode; href: string; open: boolean }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-expanded={open}
      className={cn(cardBase, interactive, "justify-center", open && "border-primary ring-2 ring-primary/30")}
    >
      <span
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground"
        style={unit.unit.color ? { backgroundColor: unit.unit.color, color: "white" } : undefined}
      >
        <Users className="size-6" />
      </span>
      <span className="line-clamp-2 text-sm leading-5 font-semibold break-words">{unit.unit.name}</span>
      <span className="text-xs text-muted-foreground">
        Team
        {unit.openCount > 0 ? <span className="text-primary tabular-nums"> · {unit.openCount} open</span> : null}
      </span>
      <ChevronDown aria-hidden="true" className={cn("mt-auto size-4 text-muted-foreground", open && "rotate-180")} />
    </Link>
  );
}
