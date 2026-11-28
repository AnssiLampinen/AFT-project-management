import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ObligationItem } from "@/components/partners/contract-bits";
import { getMember } from "@/lib/auth/session";
import { todayIso } from "@/lib/dates";
import { sortObligations } from "@/lib/partners/meta";
import { fetchObligations, partnerAccess } from "@/lib/partners/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Partner Obligations" };

/**
 * What the team owes its partners. Everyone sees their own; the partnership team, owners
 * and board see all they have access to (RLS limits the rows).
 */
export default async function ObligationsPage({ searchParams }: PageProps<"/partners/obligations">) {
  const member = await getMember();
  const supabase = await createClient();
  const access = await partnerAccess(supabase, member);
  const sp = await searchParams;
  const scope = access.private && sp.scope === "all" ? "all" : "mine";
  const showDone = sp.done === "1";
  const today = todayIso();

  const rows = sortObligations(
    await fetchObligations(supabase, {
      responsibleId: scope === "mine" ? member.person.id : undefined,
      openOnly: !showDone,
    }),
  );
  const query = (over: { scope?: string; done?: boolean }) => {
    const p = new URLSearchParams();
    const s = over.scope ?? scope;
    if (s === "all") p.set("scope", "all");
    if (over.done ?? showDone) p.set("done", "1");
    const q = p.toString();
    return q ? `?${q}` : "";
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="space-y-1">
        <Link href="/partners" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Partners
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Partner Obligations</h1>
        <p className="text-sm text-muted-foreground">
          What we promised our partners: logo placements, posts, invitations and other deliverables.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {access.private ? (
          <nav aria-label="Obligation scope" className="flex gap-1 rounded-lg bg-muted p-1">
            {(
              [
                ["mine", "Mine"],
                ["all", "All"],
              ] as const
            ).map(([key, label]) => (
              <Link
                key={key}
                href={`/partners/obligations${query({ scope: key })}`}
                aria-current={scope === key ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground",
                  scope === key && "bg-background text-foreground shadow-xs",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
        ) : (
          <span />
        )}
        <Link href={`/partners/obligations${query({ done: !showDone })}`} className="text-sm underline-offset-4 hover:underline">
          {showDone ? "Hide done and cancelled" : "Show done and cancelled"}
        </Link>
      </div>

      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {rows.length} {rows.length === 1 ? "obligation" : "obligations"}
      </p>
      {rows.length ? (
        <ul className="divide-y rounded-lg border">
          {rows.map((o) => {
            const company = o.contract?.company;
            if (!company) return null;
            return (
              <ObligationItem
                key={o.id}
                obligation={o}
                companyId={company.id}
                company={company.name}
                today={today}
                canAct={access.canEdit(company.id) || o.responsible?.id === member.person.id}
                canEdit={false}
              />
            );
          })}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          {scope === "mine" ? "Nothing you owe a partner right now." : "No open obligations."}
        </p>
      )}
    </div>
  );
}
