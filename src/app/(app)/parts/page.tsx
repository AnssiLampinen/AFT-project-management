import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { NativeSelect } from "@/components/native-select";
import { PartList } from "@/components/parts/part-bits";
import { PartsTabs } from "@/components/parts/parts-tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { can, getMember } from "@/lib/auth/session";
import { Constants } from "@/lib/database.types";
import { todayIso } from "@/lib/dates";
import { PART_STATUS_LABEL, parsePartFilter, partFilterQuery, type PartScope } from "@/lib/parts/meta";
import { fetchParts, isPartnerOwner } from "@/lib/parts/queries";
import { personName } from "@/lib/people";
import { fetchActivePeople, fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Parts" };

const SCOPES: { scope: PartScope; label: string }[] = [
  { scope: "waiting", label: "Waiting for Me" },
  { scope: "mine", label: "My Requests" },
  { scope: "all", label: "All" },
];

export default async function PartsPage({ searchParams }: PageProps<"/parts">) {
  const supabase = await createClient();
  const member = await getMember();
  const me = member.person.id;
  // Partnership people (handlers) start on their own queue.
  const handlesParts = can(member, "manage_parts") || (await isPartnerOwner(supabase, me));
  const filter = parsePartFilter(await searchParams, handlesParts ? "waiting" : "all");

  const [{ units, options: unitOptions }, people] = await Promise.all([
    fetchUnitOptions(supabase),
    fetchActivePeople(supabase),
  ]);
  const parts = await fetchParts(supabase, filter, me, units);
  const filtered = filter.status !== "open" || !!filter.unit || !!filter.q || (!!filter.handler && filter.scope !== "waiting");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Parts</h1>
          <p className="text-sm text-muted-foreground">
            Requests for parts the car needs. The team&apos;s partnerships contact sources each one.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/parts/new">
            <Plus aria-hidden="true" />
            Request a Part
          </Link>
        </Button>
      </div>

      <PartsTabs active="requests" />

      <nav aria-label="Part request scope" className="flex gap-1 rounded-lg bg-muted p-1 sm:w-fit">
        {SCOPES.map(({ scope, label }) => (
          <Link
            key={scope}
            href={`/parts${partFilterQuery(filter, { scope })}`}
            aria-current={filter.scope === scope ? "page" : undefined}
            className={cn(
              "flex-1 rounded-md px-3 py-1.5 text-center text-sm font-medium text-muted-foreground sm:flex-none",
              filter.scope === scope && "bg-background text-foreground shadow-xs",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>

      <details className="group rounded-lg border" open={filtered || undefined}>
        <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium select-none [&::-webkit-details-marker]:hidden">
          Filters{filtered ? " (active)" : ""}
          <span aria-hidden="true" className="ml-1 inline-block transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <form role="search" className="grid gap-3 border-t p-3 sm:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="scope" value={filter.scope} />
          <div className="space-y-1.5">
            <Label htmlFor="q">Search</Label>
            <Input id="q" name="q" type="search" defaultValue={filter.q} placeholder="Part name…" autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <NativeSelect id="status" name="status" defaultValue={filter.status}>
              <option value="open">Open (not received)</option>
              <option value="all">All</option>
              {Constants.public.Enums.part_status.map((s) => (
                <option key={s} value={s}>
                  {PART_STATUS_LABEL[s]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="unit">Team</Label>
            <NativeSelect id="unit" name="unit" defaultValue={filter.unit ?? ""}>
              <option value="">All teams</option>
              {unitOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          {filter.scope !== "waiting" ? (
            <div className="space-y-1.5">
              <Label htmlFor="handler">Handler</Label>
              <NativeSelect id="handler" name="handler" defaultValue={filter.handler ?? ""}>
                <option value="">Anyone</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {personName(p)}
                  </option>
                ))}
              </NativeSelect>
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            <Button type="submit" size="lg">
              Apply
            </Button>
            {filtered ? (
              <Button asChild variant="ghost" size="lg">
                <Link href={`/parts?scope=${filter.scope}`}>Clear</Link>
              </Button>
            ) : null}
          </div>
        </form>
      </details>

      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {parts.length} {parts.length === 1 ? "request" : "requests"}
      </p>
      <PartList
        parts={parts}
        today={todayIso()}
        empty={
          filter.scope === "waiting"
            ? "Nothing waiting for you."
            : filter.scope === "mine"
              ? "You haven't requested any parts."
              : "No part requests match. Try other filters."
        }
      />
    </div>
  );
}
