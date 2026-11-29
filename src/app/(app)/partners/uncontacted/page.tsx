import type { Metadata } from "next";
import { SectionHeader, partnerTabs } from "@/components/section-header";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NativeSelect } from "@/components/native-select";
import { CompanyLogo } from "@/components/partners/partner-bits";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FilterForm } from "@/components/filter-form";
import { displayHost, groupByField } from "@/lib/partners/meta";
import { fetchCompanyFields, fetchUncontacted, partnerAccess } from "@/lib/partners/queries";
import { getMember } from "@/lib/auth/session";
import { personName } from "@/lib/people";
import { createClient } from "@/lib/supabase/server";
import { addUncontactedCompany } from "../actions";

export const metadata: Metadata = { title: "Not Contacted" };

/**
 * Companies nobody has contacted yet: a shared list for future partners and suppliers.
 * Every member can browse and add; the partnership team moves them into the pipeline.
 */
export default async function UncontactedPage({ searchParams }: PageProps<"/partners/uncontacted">) {
  const supabase = await createClient();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const fieldParam = typeof sp.field === "string" ? sp.field : "";

  const member = await getMember();
  const [companies, fields, access] = await Promise.all([
    fetchUncontacted(supabase),
    fetchCompanyFields(supabase),
    partnerAccess(supabase, member),
  ]);
  const needle = q.toLowerCase();
  const shown = companies.filter((c) => {
    if (fieldParam === "none" ? c.field : fieldParam && c.field?.toLowerCase() !== fieldParam.toLowerCase()) return false;
    if (needle && ![c.name, c.field, c.about].some((v) => v?.toLowerCase().includes(needle))) return false;
    return true;
  });
  const groups = groupByField(shown);
  const filtered = !!q || !!fieldParam;

  return (
    <div className="space-y-6">
      <SectionHeader title="Partners" tabs={partnerTabs(access.private)} active="uncontacted" />
      <p className="text-sm text-muted-foreground">
        Companies to contact later, or to ask when we need something. Anyone can add one.
      </p>

      <FilterForm className="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="q">Search</Label>
          <Input id="q" name="q" type="search" defaultValue={q} placeholder="Name, field or note…" autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="field">Field</Label>
          <NativeSelect id="field" name="field" defaultValue={fieldParam}>
            <option value="">All fields</option>
            {fields.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
            <option value="none">No field set</option>
          </NativeSelect>
        </div>
        <div className="flex gap-2">
          {filtered ? (
            <Button asChild variant="ghost">
              <Link href="/partners/uncontacted">Clear</Link>
            </Button>
          ) : null}
        </div>
      </FilterForm>

      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {shown.length} {shown.length === 1 ? "company" : "companies"}
        {groups.length > 1 ? ` in ${groups.length} groups` : ""}
      </p>

      {groups.length ? (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.field ?? "none"} aria-label={g.field ?? "No field"} className="space-y-2">
              <h2 className="flex items-baseline gap-2 font-semibold">
                {g.field ?? "No field"}
                <span className="text-sm font-normal text-muted-foreground tabular-nums">{g.companies.length}</span>
              </h2>
              <ul className="divide-y rounded-lg border">
                {g.companies.map((c) => (
                  <li key={c.id}>
                    <Link href={`/partners/${c.id}`} className="flex items-start gap-3 p-3 hover:bg-muted/50">
                      <CompanyLogo company={c} />
                      <span className="min-w-0 flex-1 space-y-0.5">
                        <span className="block font-medium break-words">{c.name}</span>
                        {c.website ? (
                          <span className="block truncate text-xs text-muted-foreground">{displayHost(c.website)}</span>
                        ) : null}
                        {c.about ? <span className="block text-sm break-words text-muted-foreground">{c.about}</span> : null}
                        {c.creator ? (
                          <span className="block text-xs text-muted-foreground">Added by {personName(c.creator)}</span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          {filtered ? "No companies match." : "No companies on the list yet. Add the first one below."}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Add Company</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={addUncontactedCompany} className="grid gap-4 sm:grid-cols-2" resetOnSuccess>
            <div className="space-y-1.5">
              <Label htmlFor="new-name">Name</Label>
              <Input id="new-name" name="name" required maxLength={200} placeholder="e.g. Example Metals Oy…" autoComplete="off" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-field">Field (optional)</Label>
              <Input
                id="new-field"
                name="field"
                maxLength={100}
                list="company-fields"
                placeholder="e.g. Machining, Electronics…"
                autoComplete="off"
              />
              <datalist id="company-fields">
                {fields.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="new-website">Website (optional)</Label>
              <Input id="new-website" name="website" type="url" placeholder="https://…" spellCheck={false} autoComplete="off" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="new-about">What could they help with? (optional)</Label>
              <Textarea id="new-about" name="about" rows={2} maxLength={2000} placeholder="e.g. 5-axis CNC, did our uprights in 2024…" />
            </div>
            <div className="sm:col-span-2">
              <SubmitButton size="lg" pendingText="Adding…">
                Add Company
              </SubmitButton>
            </div>
          </ActionForm>
        </CardContent>
      </Card>
    </div>
  );
}
