import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { BoardFrame } from "@/components/board-frame";
import { PersonAvatar } from "@/components/person-avatar";
import { formatDate } from "@/lib/dates";
import {
  COMPANY_STATUS_LABEL,
  COMPANY_STATUS_TONE,
  TIER_LABEL,
  type CompanyStatus,
  type PartnerTier,
} from "@/lib/partners/meta";
import type { PipelineCompany } from "@/lib/partners/queries";
import { initials } from "@/lib/people";
import { cn } from "@/lib/utils";

/** Logo from a link (no uploads), initials when there is none. */
export function CompanyLogo({
  company,
  size = "md",
}: {
  company: { name: string; logo_url: string | null };
  size?: "sm" | "md" | "lg";
}) {
  const box = size === "lg" ? "size-16" : size === "sm" ? "size-8" : "size-12";
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white text-sm font-semibold text-neutral-700",
        box,
      )}
    >
      {company.logo_url ? (
        // External partner logos: plain <img> so any https host works without image config.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={company.logo_url}
          alt=""
          width={64}
          height={64}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="size-full object-contain p-1"
        />
      ) : (
        <span aria-hidden="true">{initials(company.name)}</span>
      )}
    </span>
  );
}

export function CompanyStatusPill({ status, className }: { status: CompanyStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap",
        COMPANY_STATUS_TONE[status],
        className,
      )}
    >
      {COMPANY_STATUS_LABEL[status]}
    </span>
  );
}

export function TierBadge({ tier }: { tier: PartnerTier }) {
  return (
    <span className="inline-flex h-5 shrink-0 items-center rounded-full border px-2 text-xs font-medium whitespace-nowrap">
      {TIER_LABEL[tier]}
    </span>
  );
}

export function FollowUp({ date, today }: { date: string | null; today: string }) {
  if (!date) return null;
  const due = date <= today;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs whitespace-nowrap tabular-nums text-muted-foreground",
        due && "font-medium text-destructive",
      )}
    >
      <CalendarClock aria-hidden="true" className="size-3.5" />
      <span className="sr-only">Follow up </span>
      {formatDate(date)}
    </span>
  );
}

function OwnerAvatars({ owners }: { owners: PipelineCompany["owners"] }) {
  if (!owners.length) return <span className="text-xs text-muted-foreground">No owner</span>;
  return (
    <span className="flex -space-x-1.5">
      {owners.slice(0, 3).map((o) => (
        <PersonAvatar key={o.id} person={o} size="sm" className="ring-2 ring-background" />
      ))}
    </span>
  );
}

export function PipelineList({
  companies,
  tiers,
  today,
}: {
  companies: PipelineCompany[];
  tiers: Map<string, PartnerTier>;
  today: string;
}) {
  if (!companies.length) {
    return (
      <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
        No companies match. Try other filters.
      </p>
    );
  }
  return (
    <ul className="divide-y rounded-lg border">
      {companies.map((c) => {
        const tier = tiers.get(c.id);
        return (
          <li key={c.id}>
            <Link href={`/partners/${c.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-muted/50">
              <CompanyLogo company={c} size="sm" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate font-medium">{c.name}</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <CompanyStatusPill status={c.status} />
                  {tier ? <TierBadge tier={tier} /> : null}
                  <FollowUp date={c.next_follow_up_on} today={today} />
                  {c.last_contact ? (
                    <span className="text-xs text-muted-foreground tabular-nums">Last contact {formatDate(c.last_contact)}</span>
                  ) : null}
                </div>
              </div>
              <OwnerAvatars owners={c.owners} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Status columns (stacked on phones, side by side on wide screens). Status is changed on the company page. */
export function PipelineBoard({
  companies,
  columns,
  today,
}: {
  companies: PipelineCompany[];
  columns: readonly CompanyStatus[];
  today: string;
}) {
  return (
    <BoardFrame columns={columns.length}>
        {columns.map((status) => {
          const items = companies.filter((c) => c.status === status);
          return (
            <section
              key={status}
              className="min-w-0 space-y-2 rounded-lg bg-muted/50 p-2"
              aria-labelledby={`col-${status}`}
            >
              <h3 id={`col-${status}`} className="flex items-center justify-between px-1 text-sm font-medium">
                {COMPANY_STATUS_LABEL[status]}
                <span className="text-xs text-muted-foreground tabular-nums">{items.length}</span>
              </h3>
              <ul className="space-y-2">
                {items.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/partners/${c.id}`}
                      className="flex items-center gap-2 rounded-md border bg-background p-2 hover:bg-muted/50"
                    >
                      <CompanyLogo company={c} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{c.name}</span>
                        <FollowUp date={c.next_follow_up_on} today={today} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {items.length ? null : (
                <p className="rounded-md border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">None</p>
              )}
            </section>
          );
        })}
    </BoardFrame>
  );
}
