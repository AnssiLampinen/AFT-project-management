import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NativeSelect } from "@/components/native-select";
import { CompanyLogo, PipelineBoard, PipelineList } from "@/components/partners/partner-bits";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getMember } from "@/lib/auth/session";
import { todayIso } from "@/lib/dates";
import {
  ACTIVE,
  BOARD_STATUSES,
  COMPANY_STATUS_LABEL,
  PIPELINE,
  customCols,
  TIER_LABEL,
  displayHost,
  filterPipeline,
  parsePipelineFilter,
  pipelineFilterQuery,
  seasonLabel,
  seasonOf,
  type PipelineScope,
} from "@/lib/partners/meta";
import {
  fetchCompanyFields,
  fetchPartnerWall,
  fetchPipeline,
  fetchTierMap,
  partnerAccess,
} from "@/lib/partners/queries";
import { personName } from "@/lib/people";
import { fetchActivePeople } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { createCompany } from "./actions";

export const metadata: Metadata = { title: "Partners" };

const SCOPES: { scope: PipelineScope; label: string }[] = [
  { scope: "all", label: "All" },
  { scope: "mine", label: "My Companies" },
  { scope: "follow-up", label: "Needs Follow-up" },
];

export default async function PartnersPage({ searchParams }: PageProps<"/partners">) {
  const member = await getMember();
  const supabase = await createClient();
  const access = await partnerAccess(supabase, member);
  const today = todayIso();
  const season = seasonOf(today);

  const [wall, pipeline, tiers, people, fields] = await Promise.all([
    fetchPartnerWall(supabase),
    access.private ? fetchPipeline(supabase) : [],
    access.private ? fetchTierMap(supabase) : new Map(),
    access.manages ? fetchActivePeople(supabase) : [],
    access.manages ? fetchCompanyFields(supabase) : [],
  ]);

  // Owners who don't see everything start on their own companies.
  const filter = parsePipelineFilter(await searchParams, access.seeAll ? "all" : "mine");
  const shown = filterPipeline(pipeline, filter, member.person.id, today);
  const owners = [...new Map(pipeline.flatMap((c) => c.owners).map((o) => [o.id, o])).values()].sort((a, b) =>
    personName(a).localeCompare(personName(b)),
  );
  const board = filter.view === "board";
  const filtered = (board ? customCols(filter.cols) : filter.status !== "active") || !!filter.owner || !!filter.q;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Partners</h1>
          <p className="text-sm text-muted-foreground">
            The companies supporting the team in {seasonLabel(season)}, and who looks after each partnership.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="lg">
            <Link href="/partners/uncontacted">Not Contacted</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/partners/obligations">Obligations</Link>
          </Button>
          {access.private ? (
            <Button asChild variant="outline" size="lg">
              <Link href="/partners/report">Report</Link>
            </Button>
          ) : null}
        </div>
      </div>

      <section aria-labelledby="wall-h" className="space-y-4">
        <h2 id="wall-h" className="text-lg font-semibold">
          Partners {seasonLabel(season)}
        </h2>
        {wall.length ? (
          wall.map((group) => (
            <div key={group.tier} className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">{TIER_LABEL[group.tier]}</h3>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {group.companies.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/partners/${c.id}`}
                      className="flex h-full items-center gap-3 rounded-lg border p-3 hover:bg-muted/50"
                    >
                      <CompanyLogo company={c} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{c.name}</span>
                        {c.website ? (
                          <span className="block truncate text-xs text-muted-foreground">{displayHost(c.website)}</span>
                        ) : null}
                        {c.owners.length ? (
                          <span className="block truncate text-xs text-muted-foreground">
                            Contact: {c.owners.map(personName).join(", ")}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">No signed partnerships for this season yet.</p>
        )}
      </section>

      {access.private ? (
        <section aria-labelledby="pipeline-h" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="pipeline-h" className="text-lg font-semibold">
              Pipeline
            </h2>
            <nav aria-label="Pipeline view" className="flex gap-1 text-sm">
              {(["list", "board"] as const).map((view) => (
                <Link
                  key={view}
                  href={`/partners${pipelineFilterQuery(filter, { view })}`}
                  aria-current={filter.view === view ? "page" : undefined}
                  className="rounded-md px-2 py-1 text-muted-foreground hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
                >
                  {view === "list" ? "List" : "Board"}
                </Link>
              ))}
            </nav>
          </div>

          <nav aria-label="Pipeline scope" className="flex gap-1 rounded-lg bg-muted p-1 sm:w-fit">
            {SCOPES.map(({ scope, label }) => (
              <Link
                key={scope}
                href={`/partners${pipelineFilterQuery(filter, { scope })}`}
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
              {filter.view === "board" ? <input type="hidden" name="view" value="board" /> : null}
              <div className="space-y-1.5">
                <Label htmlFor="q">Search</Label>
                <Input id="q" name="q" type="search" defaultValue={filter.q} placeholder="Company name…" autoComplete="off" />
              </div>
              {board ? (
                <fieldset className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                  <legend className="text-sm font-medium">Columns</legend>
                  {/* Always sent, so unchecking everything isn't read as "use the default". */}
                  <input type="hidden" name="cols" value="" />
                  <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
                    {BOARD_STATUSES.map((s) => (
                      <label key={s} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          name="cols"
                          value={s}
                          defaultChecked={filter.cols.includes(s)}
                          className="size-4 accent-primary"
                        />
                        {COMPANY_STATUS_LABEL[s]}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="status">Status</Label>
                  <NativeSelect id="status" name="status" defaultValue={filter.status}>
                    <option value="active">Active (contacted, negotiating, partner)</option>
                    <option value="all">All</option>
                    {PIPELINE.map((s) => (
                      <option key={s} value={s}>
                        {COMPANY_STATUS_LABEL[s]}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="owner">Owner</Label>
                <NativeSelect id="owner" name="owner" defaultValue={filter.owner ?? ""}>
                  <option value="">Anyone</option>
                  {owners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {personName(p)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="flex items-end gap-2">
                <Button type="submit" size="lg">
                  Apply
                </Button>
                {filtered ? (
                  <Button asChild variant="ghost" size="lg">
                    <Link href={`/partners${pipelineFilterQuery(filter, { status: "active", cols: [...ACTIVE], owner: null, q: "" })}`}>
                      Clear
                    </Link>
                  </Button>
                ) : null}
              </div>
            </form>
          </details>

          <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {shown.length} {shown.length === 1 ? "company" : "companies"}
          </p>
          {board ? (
            filter.cols.length ? (
              <PipelineBoard companies={shown} columns={filter.cols} today={today} />
            ) : (
              <p className="text-sm text-muted-foreground">Tick at least one column in Filters.</p>
            )
          ) : (
            <PipelineList companies={shown} tiers={tiers} today={today} />
          )}

          {access.manages ? (
            <Card>
              <CardHeader>
                <CardTitle>Add Company</CardTitle>
              </CardHeader>
              <CardContent>
                <ActionForm action={createCompany} className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="new-name">Name</Label>
                    <Input id="new-name" name="name" required maxLength={200} placeholder="e.g. Example Metals Oy…" autoComplete="off" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-website">Website (optional)</Label>
                    <Input id="new-website" name="website" type="url" placeholder="https://…" spellCheck={false} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-field">Field (optional)</Label>
                    <Input id="new-field" name="field" maxLength={100} list="company-fields" placeholder="e.g. Machining…" autoComplete="off" />
                    <datalist id="company-fields">
                      {fields.map((f) => (
                        <option key={f} value={f} />
                      ))}
                    </datalist>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-status">Status</Label>
                    <NativeSelect id="new-status" name="status" defaultValue="prospect">
                      {PIPELINE.map((s) => (
                        <option key={s} value={s}>
                          {COMPANY_STATUS_LABEL[s]}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-owner">Owner (optional)</Label>
                    <NativeSelect id="new-owner" name="owner_id" defaultValue="">
                      <option value="">Nobody yet</option>
                      {people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {personName(p)}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="sm:col-span-2">
                    <SubmitButton size="lg" pendingText="Adding…">
                      Add Company
                    </SubmitButton>
                  </div>
                </ActionForm>
              </CardContent>
            </Card>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
