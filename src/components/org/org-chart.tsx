import Link from "next/link";
import { ChevronDown, UserRound, Users } from "lucide-react";
import { PersonAvatar } from "@/components/person-avatar";
import { toggleHref, type ChartCard, type ChartRow } from "@/lib/org/chart";
import type { Holder, UnitNode } from "@/lib/org/tree";
import { personName } from "@/lib/people";
import { cn } from "@/lib/utils";

/**
 * Board on top, always visible. Each hierarchy level is one horizontal row of person cards.
 * Clicking a lead's card opens the team it leads as the next row. State lives in the URL
 * (?open=...), so it works without client JS and can be linked to.
 */
export function OrgChart({ rows }: { rows: ChartRow[] }) {
  return (
    <div className="space-y-4">
      {rows.map((row, level) => (
        <section
          key={row.unit?.unit.id ?? "board"}
          aria-labelledby={`org-row-${level}`}
          className={cn("rounded-xl", level > 0 && "border-t-4 bg-muted/30 pt-3")}
          style={level > 0 && row.unit?.unit.color ? { borderTopColor: row.unit.unit.color } : undefined}
        >
          <div className="mb-3 flex flex-wrap items-baseline justify-center gap-x-2 px-3 text-center">
            <h2 id={`org-row-${level}`} className="text-lg font-semibold text-balance">
              {row.unit ? row.unit.unit.name : "Board"}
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
              const href = card.leads ? toggleHref(rows, level, card.leads.unit.slug) : null;
              const open = Boolean(card.leads && row.openSlug === card.leads.unit.slug);
              const people: (Holder | null)[] = card.holders.length ? card.holders : [null];
              return people.map((holder) => (
                <li key={`${card.position.id}-${holder?.assignmentId ?? "open"}`} className="snap-start">
                  <PersonCard card={card} holder={holder} href={href} open={open} />
                </li>
              ));
            })}
            {row.unledUnits.map((unit) => (
              <li key={unit.unit.id} className="snap-start">
                <TeamCard
                  unit={unit}
                  href={toggleHref(rows, level, unit.unit.slug)}
                  open={row.openSlug === unit.unit.slug}
                />
              </li>
            ))}
          </Row>

          {row.cards.length === 0 && row.unledUnits.length === 0 ? (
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
      <ul className="mx-auto flex w-max gap-3 px-3">{children}</ul>
    </div>
  );
}

const cardBase =
  "relative flex h-full w-36 flex-col items-center gap-2 rounded-xl border bg-card p-3 text-center shadow-xs sm:w-40";
const interactive =
  "transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

function PersonCard({
  card,
  holder,
  href,
  open,
}: {
  card: ChartCard;
  holder: Holder | null;
  href: string | null;
  open: boolean;
}) {
  const vacant = holder === null;
  const className = cn(
    cardBase,
    vacant && "border-dashed border-primary/60 bg-primary/5",
    open && "border-primary ring-2 ring-primary/30",
    (href || holder) && interactive,
  );

  const body = (
    <>
      {holder ? (
        <PersonAvatar person={holder.person} size="lg" className="size-14" />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-14 items-center justify-center rounded-full border-2 border-dashed border-primary/50 text-primary"
        >
          <UserRound className="size-6" />
        </span>
      )}
      <span className="line-clamp-2 min-h-10 text-sm leading-5 font-semibold break-words">
        {holder ? personName(holder.person) : "Open position"}
      </span>
      <span className="line-clamp-2 text-xs leading-4 break-words text-muted-foreground">
        {card.position.title}
        {holder?.kind === "secondary" ? " (helping)" : null}
      </span>
      {card.leads ? (
        <span
          className={cn(
            "mt-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
            open ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          <Users aria-hidden="true" className="size-3" />
          <span className="max-w-24 truncate">{card.leads.unit.name}</span>
          {!open && card.leads.openCount > 0 ? (
            <span className="tabular-nums">· {card.leads.openCount} open</span>
          ) : null}
          <ChevronDown aria-hidden="true" className={cn("size-3", open && "rotate-180")} />
        </span>
      ) : null}
    </>
  );

  // Lead cards toggle their team; other filled cards open the person's profile.
  if (href) {
    return (
      <Link
        href={href}
        scroll={false}
        aria-expanded={open}
        aria-label={`${holder ? personName(holder.person) : "Open position"}, ${card.position.title}. ${open ? "Hide" : "Show"} ${card.leads!.unit.name}`}
        className={className}
      >
        {body}
      </Link>
    );
  }
  if (holder) {
    return (
      <Link href={`/people/${holder.person.id}`} className={className}>
        {body}
      </Link>
    );
  }
  return <div className={className}>{body}</div>;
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
        className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground"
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
