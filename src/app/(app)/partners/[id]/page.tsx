import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, FolderOpen, Mail, Phone, Star, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NativeSelect } from "@/components/native-select";
import { PartList } from "@/components/parts/part-bits";
import {
  ContractFields,
  ContractItems,
  ContractSummary,
  ObligationFields,
  ObligationItem,
} from "@/components/partners/contract-bits";
import { CompanyLogo, CompanyStatusPill, FollowUp, TierBadge } from "@/components/partners/partner-bits";
import { PersonAvatar } from "@/components/person-avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getMember } from "@/lib/auth/session";
import { formatDate, todayIso } from "@/lib/dates";
import { check } from "@/lib/org/queries";
import { formatEur } from "@/lib/parts/meta";
import { PART_LIST_SELECT } from "@/lib/parts/queries";
import {
  COMPANY_STATUS_LABEL,
  INTERACTION_LABEL,
  PIPELINE,
  displayHost,
  seasonLabel,
  seasonOf,
  seasonRange,
  sortObligations,
} from "@/lib/partners/meta";
import {
  fetchCompany,
  fetchCompanyFields,
  fetchCompanyPrivate,
  fetchInventoryOptions,
  fetchObligations,
  fetchTierMap,
  partnerAccess,
} from "@/lib/partners/queries";
import { personName } from "@/lib/people";
import { uuid } from "@/lib/schemas";
import { fetchActivePeople } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { Constants } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { DateInput } from "@/components/date-input";
import {
  addContact,
  addContract,
  addObligation,
  addOwner,
  clearFollowUp,
  deleteCompany,
  deleteContact,
  deleteContract,
  deleteInteraction,
  logInteraction,
  removeOwner,
  updateCompany,
  updateContact,
  updateContract,
} from "../actions";

export const metadata: Metadata = { title: "Partner" };

type ContactValues = {
  name?: string;
  title?: string | null;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  is_primary?: boolean;
};

function ContactFields({ idPrefix, values = {} }: { idPrefix: string; values?: ContactValues }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-name`}>Name</Label>
        <Input id={`${idPrefix}-name`} name="name" required maxLength={200} defaultValue={values.name} autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-title`}>Role (optional)</Label>
        <Input id={`${idPrefix}-title`} name="title" maxLength={200} defaultValue={values.title ?? ""} placeholder="e.g. Marketing Manager…" autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-email`}>Email (optional)</Label>
        <Input id={`${idPrefix}-email`} name="email" type="email" maxLength={320} defaultValue={values.email ?? ""} spellCheck={false} autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-phone`}>Phone (optional)</Label>
        <Input id={`${idPrefix}-phone`} name="phone" type="tel" maxLength={50} defaultValue={values.phone ?? ""} autoComplete="off" />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-notes`}>Notes (optional)</Label>
        <Textarea id={`${idPrefix}-notes`} name="notes" rows={2} maxLength={5000} defaultValue={values.notes ?? ""} />
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="is_primary" defaultChecked={values.is_primary} className="size-4 accent-primary" />
        Primary contact
      </label>
    </div>
  );
}

export default async function PartnerPage({ params, searchParams }: PageProps<"/partners/[id]">) {
  const { id } = await params;
  // Reminder notifications link to ?contract= or ?obligation= to point at the item.
  const sp = await searchParams;
  const focusContract = typeof sp.contract === "string" ? sp.contract : null;
  const focusObligation = typeof sp.obligation === "string" ? sp.obligation : null;
  if (!uuid.safeParse(id).success) notFound();
  const member = await getMember();
  const supabase = await createClient();
  const access = await partnerAccess(supabase, member);
  const canSee = access.canSee(id);
  const canEdit = access.canEdit(id);
  const today = todayIso();
  const season = seasonOf(today);

  const [company, priv, tiers, parts, people, myObligations, inventory, fields] = await Promise.all([
    fetchCompany(supabase, id),
    canSee ? fetchCompanyPrivate(supabase, id) : null,
    fetchTierMap(supabase),
    supabase
      .from("part_requests")
      .select(PART_LIST_SELECT)
      .eq("company_id", id)
      .order("created_at", { ascending: false })
      .limit(200)
      .then(check),
    canEdit ? fetchActivePeople(supabase) : [],
    // Someone responsible for an obligation but outside the partnership team still sees theirs.
    canSee ? [] : fetchObligations(supabase, { responsibleId: member.person.id, openOnly: false }),
    canEdit ? fetchInventoryOptions(supabase) : [],
    canEdit ? fetchCompanyFields(supabase) : [],
  ]);
  const mine = sortObligations(myObligations.filter((o) => o.contract?.company?.id === id));
  if (!company) notFound();
  const tier = tiers.get(id);
  const partsValue = parts.reduce((sum, p) => sum + (p.partner_value_eur ?? 0), 0);
  // In-kind part requests from this partner, by the season they were requested in (as in the report).
  const inKindParts = (season: number) => {
    const { from, to } = seasonRange(season);
    return parts.filter((p) => {
      const day = p.created_at.slice(0, 10);
      return p.sourcing_method === "partner_in_kind" && p.status !== "cancelled" && day >= from && day <= to;
    });
  };
  const ownerIds = new Set(company.owners.map((o) => o.id));

  return (
    <div className="max-w-3xl space-y-8">
      <div className="space-y-3">
        <Link href="/partners" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Partners
        </Link>
        <div className="flex items-start gap-4">
          <CompanyLogo company={company} size="lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight break-words">{company.name}</h1>
            <div className="flex flex-wrap items-center gap-2">
              {tier ? <TierBadge tier={tier} /> : null}
              {priv ? <CompanyStatusPill status={priv.profile.status} /> : null}
              {company.field ? (
                <span className="inline-flex h-5 items-center rounded-full border px-2 text-xs text-muted-foreground">
                  {company.field}
                </span>
              ) : null}
              {company.website ? (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
                >
                  <ExternalLink aria-hidden="true" className="size-3.5" />
                  {displayHost(company.website)}
                </a>
              ) : null}
            </div>
            {company.about ? <p className="text-sm whitespace-pre-wrap break-words">{company.about}</p> : null}
          </div>
        </div>
      </div>

      <section aria-labelledby="owners-h" className="space-y-3">
        <h2 id="owners-h" className="font-semibold">
          Partnership Owners
        </h2>
        {company.owners.length ? (
          <ul className="flex flex-wrap gap-2">
            {company.owners.map((o) => (
              <li key={o.id} className="flex items-center gap-1 rounded-full border py-1 pr-1 pl-1">
                <Link href={`/people/${o.id}`} className="flex items-center gap-2 pr-2 text-sm hover:underline">
                  <PersonAvatar person={o} size="sm" />
                  {personName(o)}
                </Link>
                {access.manages ? (
                  <ActionForm action={removeOwner.bind(null, id, o.id)} confirm={`Remove ${personName(o)} as owner?`}>
                    <SubmitButton variant="ghost" size="icon-xs" aria-label={`Remove ${personName(o)}`} pendingText="…">
                      <X aria-hidden="true" />
                    </SubmitButton>
                  </ActionForm>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nobody owns this partnership yet.</p>
        )}
        {access.manages ? (
          <details>
            <summary className="cursor-pointer text-sm text-muted-foreground select-none">Add Owner</summary>
            <ActionForm action={addOwner.bind(null, id)} className="mt-2 flex flex-wrap items-end gap-2" resetOnSuccess>
              <div className="min-w-0 flex-1 space-y-1.5">
                <Label htmlFor="owner-person">Member</Label>
                <NativeSelect id="owner-person" name="person_id" required defaultValue="">
                  <option value="" disabled>
                    Pick a member…
                  </option>
                  {people
                    .filter((p) => !ownerIds.has(p.id))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {personName(p)}
                      </option>
                    ))}
                </NativeSelect>
              </div>
              <SubmitButton variant="outline">Add</SubmitButton>
            </ActionForm>
          </details>
        ) : null}
      </section>

      {priv ? (
        <>
          <section aria-labelledby="overview-h" className="space-y-3">
            <h2 id="overview-h" className="font-semibold">
              Overview
            </h2>
            <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
              <dt className="text-muted-foreground">Next follow-up</dt>
              <dd className="flex flex-wrap items-center gap-2">
                {priv.profile.next_follow_up_on ? (
                  <>
                    <FollowUp date={priv.profile.next_follow_up_on} today={today} />
                    {canEdit ? (
                      <ActionForm action={clearFollowUp.bind(null, id)}>
                        <SubmitButton variant="link" size="sm" className="h-auto px-0" pendingText="…">
                          Mark Done
                        </SubmitButton>
                      </ActionForm>
                    ) : null}
                  </>
                ) : (
                  "–"
                )}
              </dd>
              <dt className="text-muted-foreground">Last contact</dt>
              <dd className="tabular-nums">
                {priv.interactions[0] ? formatDate(priv.interactions[0].occurred_on) : "–"}
              </dd>
              <dt className="text-muted-foreground">Drive folder</dt>
              <dd>
                {priv.profile.drive_folder_url ? (
                  <a
                    href={priv.profile.drive_folder_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
                  >
                    <FolderOpen aria-hidden="true" className="size-4" />
                    Open in Drive
                  </a>
                ) : (
                  "–"
                )}
              </dd>
            </dl>
            {priv.profile.notes ? (
              <p className="rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-wrap break-words">{priv.profile.notes}</p>
            ) : null}
          </section>

          <section aria-labelledby="contracts-h" className="space-y-3">
            <h2 id="contracts-h" className="font-semibold">
              Contracts &amp; Obligations
            </h2>
            {priv.contracts.length ? (
              <ol className="space-y-4">
                {priv.contracts.map((c) => (
                  <li
                    key={c.id}
                    id={`contract-${c.id}`}
                    className={cn("space-y-3 rounded-lg border p-3", focusContract === c.id && "ring-2 ring-primary/40")}
                  >
                    <ContractSummary contract={c} />
                    {c.notes ? <p className="text-sm whitespace-pre-wrap break-words text-muted-foreground">{c.notes}</p> : null}
                    <ContractItems
                      companyId={id}
                      contractId={c.id}
                      items={c.items}
                      parts={inKindParts(c.season_start_year)}
                      canEdit={canEdit}
                      inventory={inventory}
                    />
                    <div className="space-y-2">
                      <h3 className="text-sm font-medium">
                        What we owe{" "}
                        <span className="font-normal text-muted-foreground tabular-nums">
                          ({c.obligations.filter((o) => o.status === "todo").length} open)
                        </span>
                      </h3>
                      {c.obligations.length ? (
                        <ul className="divide-y rounded-md border">
                          {sortObligations(c.obligations).map((o) => (
                            <ObligationItem
                              key={o.id}
                              obligation={o}
                              companyId={id}
                              today={today}
                              canAct={canEdit || o.responsible?.id === member.person.id}
                              canEdit={canEdit}
                              people={people}
                              highlight={focusObligation === o.id}
                            />
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted-foreground">No obligations recorded.</p>
                      )}
                      {canEdit ? (
                        <details>
                          <summary className="cursor-pointer text-sm text-muted-foreground select-none">Add Obligation</summary>
                          <ActionForm action={addObligation.bind(null, id, c.id)} className="mt-2 space-y-3" resetOnSuccess>
                            <ObligationFields idPrefix={`new-obl-${c.id}`} people={people} />
                            <SubmitButton size="sm" pendingText="Adding…">
                              Add Obligation
                            </SubmitButton>
                          </ActionForm>
                        </details>
                      ) : null}
                    </div>
                    {canEdit ? (
                      <details open={focusContract === c.id || undefined}>
                        <summary className="cursor-pointer text-xs text-muted-foreground select-none">Edit Contract</summary>
                        <div className="mt-2 space-y-3">
                          <ActionForm action={updateContract.bind(null, id, c.id)} className="space-y-3">
                            <ContractFields idPrefix={`contract-${c.id}`} season={season} values={c} hasItems={c.items.length > 0} />
                            <SubmitButton variant="outline" size="sm">
                              Save Contract
                            </SubmitButton>
                          </ActionForm>
                          <ActionForm
                            action={deleteContract.bind(null, id, c.id)}
                            confirm={`Delete the ${seasonLabel(c.season_start_year)} contract and its obligations?`}
                          >
                            <SubmitButton variant="link" size="sm" className="h-auto px-0 text-destructive" pendingText="Deleting…">
                              Delete Contract
                            </SubmitButton>
                          </ActionForm>
                        </div>
                      </details>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">No contracts yet.</p>
            )}
            {canEdit ? (
              <details className="rounded-lg border">
                <summary className="cursor-pointer px-3 py-2 text-sm font-medium select-none">Add Contract</summary>
                <ActionForm action={addContract.bind(null, id)} className="space-y-3 border-t p-3" resetOnSuccess>
                  <ContractFields idPrefix="new-contract" season={season} />
                  <SubmitButton pendingText="Adding…">Add Contract</SubmitButton>
                </ActionForm>
              </details>
            ) : null}
          </section>

          <section aria-labelledby="contacts-h" className="space-y-3">
            <h2 id="contacts-h" className="font-semibold">
              Contacts <span className="text-sm font-normal text-muted-foreground tabular-nums">({priv.contacts.length})</span>
            </h2>
            {priv.contacts.length ? (
              <ul className="divide-y rounded-lg border">
                {priv.contacts.map((c) => (
                  <li key={c.id} className="space-y-1 px-3 py-3">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {c.name}
                      {c.is_primary ? (
                        <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
                          <Star aria-hidden="true" className="size-3" />
                          Primary
                        </span>
                      ) : null}
                    </p>
                    {c.title ? <p className="text-xs text-muted-foreground">{c.title}</p> : null}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      {c.email ? (
                        <a href={`mailto:${c.email}`} className="inline-flex min-w-0 items-center gap-1 break-all text-primary underline-offset-4 hover:underline">
                          <Mail aria-hidden="true" className="size-3.5 shrink-0" />
                          {c.email}
                        </a>
                      ) : null}
                      {c.phone ? (
                        <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline">
                          <Phone aria-hidden="true" className="size-3.5" />
                          {c.phone}
                        </a>
                      ) : null}
                    </div>
                    {c.notes ? <p className="text-sm whitespace-pre-wrap break-words text-muted-foreground">{c.notes}</p> : null}
                    {canEdit ? (
                      <details>
                        <summary className="cursor-pointer text-xs text-muted-foreground select-none">Edit Contact</summary>
                        <div className="mt-2 space-y-3">
                          <ActionForm action={updateContact.bind(null, id, c.id)} className="space-y-3">
                            <ContactFields idPrefix={`contact-${c.id}`} values={c} />
                            <SubmitButton variant="outline" size="sm">
                              Save Contact
                            </SubmitButton>
                          </ActionForm>
                          <ActionForm action={deleteContact.bind(null, id, c.id)} confirm={`Remove ${c.name}?`}>
                            <SubmitButton variant="link" size="sm" className="h-auto px-0 text-destructive" pendingText="Removing…">
                              Remove Contact
                            </SubmitButton>
                          </ActionForm>
                        </div>
                      </details>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No contacts yet.</p>
            )}
            {canEdit ? (
              <details className="rounded-lg border">
                <summary className="cursor-pointer px-3 py-2 text-sm font-medium select-none">Add Contact</summary>
                <ActionForm action={addContact.bind(null, id)} className="space-y-3 border-t p-3" resetOnSuccess>
                  <ContactFields idPrefix="new-contact" />
                  <SubmitButton pendingText="Adding…">Add Contact</SubmitButton>
                </ActionForm>
              </details>
            ) : null}
          </section>

          <section aria-labelledby="log-h" className="space-y-3">
            <h2 id="log-h" className="font-semibold">
              Log <span className="text-sm font-normal text-muted-foreground tabular-nums">({priv.interactions.length})</span>
            </h2>
            {canEdit ? (
              <details className="rounded-lg border">
                <summary className="cursor-pointer px-3 py-2 text-sm font-medium select-none">Log Contact</summary>
                <div className="border-t p-3">
                  <ActionForm action={logInteraction.bind(null, id)} className="grid gap-3 sm:grid-cols-2" resetOnSuccess>
                    <div className="space-y-1.5">
                      <Label htmlFor="log-date">Date</Label>
                      <DateInput id="log-date" name="occurred_on" required defaultValue={today} max={today} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="log-kind">Type</Label>
                      <NativeSelect id="log-kind" name="kind" defaultValue="email">
                        {Constants.public.Enums.interaction_kind.map((k) => (
                          <option key={k} value={k}>
                            {INTERACTION_LABEL[k]}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="log-summary">What happened</Label>
                      <Textarea id="log-summary" name="summary" required rows={3} maxLength={5000} placeholder="e.g. Sent the partnership deck, they reply after their budget meeting…" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="log-follow-up">Next follow-up (optional)</Label>
                      <DateInput id="log-follow-up" name="next_follow_up_on" min={today} />
                    </div>
                    <div className="flex items-end">
                      <SubmitButton pendingText="Logging…">Log</SubmitButton>
                    </div>
                  </ActionForm>
                </div>
              </details>
            ) : null}
            {priv.interactions.length ? (
              <ol className="space-y-3">
                {priv.interactions.map((i) => (
                  <li key={i.id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{INTERACTION_LABEL[i.kind]}</span>
                      <span className="tabular-nums">{formatDate(i.occurred_on)}</span>
                      {i.person ? <span>· {personName(i.person)}</span> : null}
                      {canEdit && (access.manages || i.person?.id === member.person.id) ? (
                        <ActionForm action={deleteInteraction.bind(null, id, i.id)} confirm="Remove this log entry?">
                          <SubmitButton variant="link" size="sm" className="h-auto px-0 text-xs text-muted-foreground" pendingText="…">
                            Remove
                          </SubmitButton>
                        </ActionForm>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm whitespace-pre-wrap break-words">{i.summary}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing logged yet.</p>
            )}
          </section>
        </>
      ) : null}

      {mine.length ? (
        <section aria-labelledby="my-obligations-h" className="space-y-3">
          <h2 id="my-obligations-h" className="font-semibold">
            Your Obligations to {company.name}
          </h2>
          <ul className="divide-y rounded-lg border">
            {mine.map((o) => (
              <ObligationItem
                key={o.id}
                obligation={o}
                companyId={id}
                today={today}
                canAct
                canEdit={false}
                highlight={focusObligation === o.id}
              />
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="parts-h" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="parts-h" className="font-semibold">
            Parts From {company.name}
          </h2>
          {partsValue > 0 ? (
            <span className="text-sm text-muted-foreground tabular-nums">Value received {formatEur(partsValue)}</span>
          ) : null}
        </div>
        <PartList parts={parts} today={today} empty="No part requests with this company." />
      </section>

      {priv && canEdit ? (
        <details className="rounded-lg border">
          <summary className="cursor-pointer px-4 py-3 font-medium select-none">Edit Partner</summary>
          <div className="space-y-6 border-t p-4">
            <ActionForm action={updateCompany.bind(null, id)} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-name">Name</Label>
                <Input id="edit-name" name="name" required maxLength={200} defaultValue={company.name} autoComplete="off" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-status">Status</Label>
                <NativeSelect id="edit-status" name="status" defaultValue={priv.profile.status}>
                  {PIPELINE.map((s) => (
                    <option key={s} value={s}>
                      {COMPANY_STATUS_LABEL[s]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-website">Website (optional)</Label>
                <Input id="edit-website" name="website" type="url" defaultValue={company.website ?? ""} placeholder="https://…" spellCheck={false} autoComplete="off" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-field">Field (optional)</Label>
                <Input
                  id="edit-field"
                  name="field"
                  maxLength={100}
                  list="company-fields"
                  defaultValue={company.field ?? ""}
                  placeholder="e.g. Machining…"
                  autoComplete="off"
                />
                <datalist id="company-fields">
                  {fields.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-about">What could they help with? (optional, visible to all members)</Label>
                <Textarea id="edit-about" name="about" rows={2} maxLength={2000} defaultValue={company.about ?? ""} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-logo">Logo image link (optional)</Label>
                <Input id="edit-logo" name="logo_url" type="url" defaultValue={company.logo_url ?? ""} placeholder="https://…/logo.png" spellCheck={false} autoComplete="off" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-drive">Drive folder (optional)</Label>
                <Input id="edit-drive" name="drive_folder_url" type="url" defaultValue={priv.profile.drive_folder_url ?? ""} placeholder="https://drive.google.com/…" spellCheck={false} autoComplete="off" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-follow-up">Next follow-up (optional)</Label>
                <DateInput id="edit-follow-up" name="next_follow_up_on" defaultValue={priv.profile.next_follow_up_on ?? ""} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-notes">Notes (optional)</Label>
                <Textarea id="edit-notes" name="notes" rows={4} maxLength={20000} defaultValue={priv.profile.notes ?? ""} />
              </div>
              <div className="sm:col-span-2">
                <SubmitButton size="lg">Save Partner</SubmitButton>
              </div>
            </ActionForm>
            {access.manages ? (
              <ActionForm
                action={deleteCompany.bind(null, id)}
                confirm={`Delete ${company.name}? Contacts, contracts and the log are deleted too; part requests keep their data but lose the link.`}
              >
                <SubmitButton variant="destructive" pendingText="Deleting…">
                  Delete Company
                </SubmitButton>
              </ActionForm>
            ) : null}
          </div>
        </details>
      ) : null}
    </div>
  );
}
