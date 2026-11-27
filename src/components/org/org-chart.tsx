import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { PersonAvatar } from "@/components/person-avatar";
import { Badge } from "@/components/ui/badge";
import { toggleHref, type ChartCard, type ChartRow } from "@/lib/org/chart";
import { personName } from "@/lib/people";
import { cn } from "@/lib/utils";

/**
 * Board on top, always visible. Clicking a lead opens the team it leads as a new row below.
 * State lives in the URL (?open=...), so it works without client JS and can be linked to.
 */
export function OrgChart({ rows }: { rows: ChartRow[] }) {
  return (
    <div className="space-y-6">
      {rows.map((row, level) => (
        <section
          key={row.unit?.unit.id ?? "board"}
          aria-labelledby={`org-row-${level}`}
          className={cn(level > 0 && "rounded-xl border-t-4 bg-muted/30 p-3 sm:p-4")}
          style={level > 0 && row.unit?.unit.color ? { borderTopColor: row.unit.unit.color } : undefined}
        >
          <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
            <h2 id={`org-row-${level}`} className="text-lg font-semibold text-balance">
              {row.unit ? row.unit.unit.name : "Board"}
            </h2>
            {row.unit?.unit.description ? (
              <p className="text-sm text-muted-foreground">{row.unit.unit.description}</p>
            ) : null}
          </div>

          {row.cards.length ? (
            <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto overscroll-x-contain px-1 pb-2 md:flex-wrap md:overflow-visible">
              {row.cards.map((card) => (
                <PositionCard
                  key={card.position.id}
                  card={card}
                  open={Boolean(card.leads && row.openSlug === card.leads.unit.slug)}
                  href={card.leads ? toggleHref(rows, level, card.leads.unit.slug) : null}
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No positions yet.</p>
          )}

          {row.unledUnits.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {row.unledUnits.map((n) => {
                const open = row.openSlug === n.unit.slug;
                return (
                  <li key={n.unit.id}>
                    <Link
                      href={toggleHref(rows, level, n.unit.slug)}
                      scroll={false}
                      aria-expanded={open}
                      className={cn(
                        "inline-flex min-h-10 items-center gap-1.5 rounded-lg border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                        open && "border-primary text-primary",
                      )}
                    >
                      {open ? <ChevronDown aria-hidden="true" className="size-4" /> : <ChevronRight aria-hidden="true" className="size-4" />}
                      {n.unit.name}
                      {n.openCount > 0 ? (
                        <span className="text-xs text-primary tabular-nums">{n.openCount} open</span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </section>
      ))}
    </div>
  );
}

function PositionCard({ card, open, href }: { card: ChartCard; open: boolean; href: string | null }) {
  const { position, holders, isOpen, leads } = card;
  const capacity =
    position.max_holders && position.max_holders > 1 ? `${holders.length}/${position.max_holders}` : null;

  return (
    <li
      className={cn(
        "flex w-60 shrink-0 snap-start flex-col rounded-xl border bg-card shadow-xs",
        isOpen && "border-dashed border-primary/60 bg-primary/5",
        open && "border-primary ring-2 ring-primary/30",
      )}
    >
      <div className="flex-1 space-y-2 p-3">
        <div className="space-y-1">
          <p className="leading-snug font-semibold break-words">{position.title}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {isOpen ? <Badge>Open</Badge> : null}
            {position.is_lead ? <Badge variant="secondary">Lead</Badge> : null}
            {capacity ? <span className="text-xs text-muted-foreground tabular-nums">{capacity}</span> : null}
          </div>
        </div>

        {holders.length ? (
          <ul className="space-y-1.5">
            {holders.map((h) => (
              <li key={h.assignmentId}>
                <Link
                  href={`/people/${h.person.id}`}
                  className="flex min-w-0 items-center gap-2 rounded-md text-sm hover:underline"
                >
                  <PersonAvatar person={h.person} size="sm" />
                  <span className="truncate">{personName(h.person)}</span>
                  {h.kind === "secondary" ? (
                    <span className="shrink-0 text-xs text-muted-foreground">(helping)</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nobody yet</p>
        )}
      </div>

      {leads && href ? (
        <Link
          href={href}
          scroll={false}
          aria-expanded={open}
          className={cn(
            "flex min-h-11 items-center justify-between gap-2 rounded-b-xl border-t px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            open && "bg-primary text-primary-foreground hover:bg-primary/90",
          )}
        >
          <span className="truncate">
            {open ? "Hide" : "Show"} {leads.unit.name}
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {leads.openCount > 0 && !open ? (
              <span className="text-xs text-primary tabular-nums">{leads.openCount} open</span>
            ) : null}
            {open ? <ChevronDown aria-hidden="true" className="size-4" /> : <ChevronRight aria-hidden="true" className="size-4" />}
          </span>
        </Link>
      ) : null}
    </li>
  );
}
