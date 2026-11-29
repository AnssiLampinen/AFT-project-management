import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, ExternalLink, PackagePlus, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NativeSelect } from "@/components/native-select";
import { Arrival, NeededBy, PartStatusPill } from "@/components/parts/part-bits";
import { PartFields } from "@/components/parts/part-fields";
import { PersonAvatar } from "@/components/person-avatar";
import { StatusPill } from "@/components/tasks/task-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { can, getMember } from "@/lib/auth/session";
import { Constants } from "@/lib/database.types";
import { formatDate, todayIso } from "@/lib/dates";
import { check } from "@/lib/org/queries";
import {
  PART_FLOW,
  PART_STATUS_LABEL,
  SOURCING_LABEL,
  formatEur,
  formatQuantity,
} from "@/lib/parts/meta";
import { PART_LIST_SELECT, canEditPart, canSourcePart, fetchCompanies } from "@/lib/parts/queries";
import { personName } from "@/lib/people";
import { uuid } from "@/lib/schemas";
import { linkLabel } from "@/lib/tasks/format";
import { fetchActivePeople, fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { DateInput } from "@/components/date-input";
import {
  addPartLink,
  deletePart,
  linkTask,
  removePartLink,
  addSupplier,
  removeSupplier,
  setCurrentSupplier,
  updateSupplier,
  setPartStatus,
  unlinkTaskPart,
  updatePart,
  updateSourcing,
} from "../actions";

export const metadata: Metadata = { title: "Part Request" };

export default async function PartPage({ params }: PageProps<"/parts/[id]">) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [member, part, links, tasks, stock, suppliers] = await Promise.all([
    getMember(),
    supabase
      .from("part_requests")
      .select(`${PART_LIST_SELECT}, description`)
      .eq("id", id)
      .maybeSingle()
      .then(check),
    supabase.from("part_links").select("id, url, title").eq("part_request_id", id).order("created_at").then(check),
    supabase
      .from("task_parts")
      .select("id, task:tasks(id, title, status)")
      .eq("part_request_id", id)
      .order("created_at")
      .then(check),
    supabase
      .from("inventory_items")
      .select("id, name, quantity, uom")
      .eq("part_request_id", id)
      .order("created_at")
      .then(check),
    supabase
      .from("part_suppliers")
      .select("id, quoted_unit_price_eur, note, company:companies(id, name, website)")
      .eq("part_request_id", id)
      .order("created_at")
      .then(check),
  ]);
  if (!part) notFound();

  const me = member.person.id;
  const managesParts = can(member, "manage_parts");
  const editable = canEditPart(part, me, managesParts);
  const sourcing = canSourcePart(part, me, managesParts);
  const canAddCompany = managesParts || can(member, "manage_partners");
  const deletable = managesParts || (part.requested_by === me && part.status === "requested");
  const flowIndex = PART_FLOW.indexOf(part.status);

  const [people, companies, unitData, openTasks] = await Promise.all([
    sourcing ? fetchActivePeople(supabase) : [],
    editable ? fetchCompanies(supabase) : [],
    editable ? fetchUnitOptions(supabase) : { options: [] },
    editable
      ? supabase
          .from("tasks")
          .select("id, title")
          .not("status", "in", "(done,cancelled)")
          .order("title")
          .limit(500)
          .then(check)
      : [],
  ]);
  const linkedTaskIds = new Set(tasks.flatMap((t) => (t.task ? [t.task.id] : [])));

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/parts" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Parts
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight break-words">
          {part.name}
          <span className="ml-2 text-lg font-normal text-muted-foreground tabular-nums">
            × {formatQuantity(part.quantity)}
          </span>
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <PartStatusPill status={part.status} />
          <NeededBy date={part.needed_by} status={part.status} today={todayIso()} />
          <Arrival expected={part.expected_on} needed={part.needed_by} status={part.status} today={todayIso()} />
          {part.unit ? (
            <Link href={`/parts?scope=all&unit=${part.unit.id}`} className="text-muted-foreground hover:underline">
              {part.unit.name}
            </Link>
          ) : null}
        </div>
      </div>

      {part.status !== "cancelled" ? (
        <ol aria-label="Progress" className="flex gap-1">
          {PART_FLOW.map((s, i) => {
            const done = i < flowIndex;
            const current = i === flowIndex;
            return (
              <li key={s} className="min-w-0 flex-1" aria-current={current ? "step" : undefined}>
                {/* Handlers and parts managers can jump to any step, forwards or back. */}
                <ActionForm action={setPartStatus.bind(null, part.id, s)}>
                  <button
                    type="submit"
                    disabled={!sourcing || current}
                    title={sourcing && !current ? `Set status to ${PART_STATUS_LABEL[s]}` : undefined}
                    className="group w-full space-y-1.5 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 enabled:cursor-pointer disabled:cursor-default"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "block h-1.5 rounded-full transition-colors",
                        done || current ? "bg-primary" : "bg-muted group-enabled:group-hover:bg-primary/40",
                      )}
                    />
                    <span
                      className={cn(
                        "flex items-center gap-1 truncate text-xs",
                        current ? "font-semibold" : "text-muted-foreground group-enabled:group-hover:text-foreground",
                      )}
                    >
                      {done ? <Check aria-hidden="true" className="size-3 shrink-0" /> : null}
                      {PART_STATUS_LABEL[s]}
                      {done ? <span className="sr-only"> (done)</span> : null}
                    </span>
                  </button>
                </ActionForm>
              </li>
            );
          })}
        </ol>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-8">
          {sourcing ? (
            <section aria-labelledby="sourcing-h" className="space-y-4 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="sourcing-h" className="text-lg font-semibold">
                  Sourcing
                </h2>
              </div>
              <ActionForm action={updateSourcing.bind(null, part.id)} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="src-status">Status</Label>
                    <NativeSelect id="src-status" name="status" defaultValue={part.status}>
                      {Constants.public.Enums.part_status.map((s) => (
                        <option key={s} value={s}>
                          {PART_STATUS_LABEL[s]}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="src-method">How we get it</Label>
                    <NativeSelect id="src-method" name="sourcing_method" defaultValue={part.sourcing_method}>
                      {Constants.public.Enums.sourcing_method.map((s) => (
                        <option key={s} value={s}>
                          {SOURCING_LABEL[s]}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="src-handler">Handler</Label>
                    <NativeSelect id="src-handler" name="handler_id" defaultValue={part.handler_id ?? ""}>
                      <option value="">Nobody</option>
                      {people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {personName(p)}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="src-expected">Expected arrival (optional)</Label>
                    <DateInput id="src-expected" name="expected_on" defaultValue={part.expected_on ?? ""} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="src-quantity">Quantity</Label>
                    <Input
                      id="src-quantity"
                      name="quantity"
                      required
                      inputMode="decimal"
                      defaultValue={part.quantity}
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="src-estimated">Estimated unit price € (optional)</Label>
                    <Input
                      id="src-estimated"
                      name="estimated_unit_price_eur"
                      inputMode="decimal"
                      defaultValue={part.estimated_unit_price_eur ?? ""}
                      placeholder="0.00"
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="src-actual">Actual unit price € (optional)</Label>
                    <Input
                      id="src-actual"
                      name="actual_unit_price_eur"
                      inputMode="decimal"
                      defaultValue={part.actual_unit_price_eur ?? ""}
                      placeholder="0.00"
                      aria-describedby="src-actual-hint"
                      autoComplete="off"
                    />
                    <p id="src-actual-hint" className="text-xs text-muted-foreground">
                      What one unit is really worth (list price).
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="src-paid">Unit price we paid € (optional)</Label>
                    <Input
                      id="src-paid"
                      name="paid_unit_price_eur"
                      inputMode="decimal"
                      defaultValue={part.paid_unit_price_eur ?? ""}
                      placeholder="0.00"
                      aria-describedby="src-paid-hint"
                      autoComplete="off"
                    />
                    <p id="src-paid-hint" className="text-xs text-muted-foreground">
                      Empty counts as 0 for partner in kind, as full price otherwise.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="src-company">Current supplier</Label>
                    <NativeSelect id="src-company" name="company_id" defaultValue={part.company?.id ?? ""}>
                      <option value="">None yet</option>
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  {canAddCompany ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="src-new-company">Or add a new one</Label>
                      <Input id="src-new-company" name="new_company" maxLength={200} placeholder="Company name…" autoComplete="off" />
                    </div>
                  ) : null}
                </div>
                <SubmitButton variant="outline" pendingText="Saving…">
                  Save Sourcing
                </SubmitButton>
              </ActionForm>
            </section>
          ) : null}

          <section aria-labelledby="suppliers-h" className="space-y-3">
            <h2 id="suppliers-h" className="text-lg font-semibold">
              Suppliers
            </h2>
            {suppliers.length ? (
              <ul className="divide-y rounded-lg border">
                {/* Current supplier first, the rest in the order they were added. */}
                {[...suppliers]
                  .sort((a, b) => Number(b.company?.id === part.company?.id) - Number(a.company?.id === part.company?.id))
                  .map((s) => {
                  if (!s.company) return null;
                  const current = s.company.id === part.company?.id;
                  return (
                    <li key={s.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2", current && "bg-primary/5")}>
                      <div className="min-w-0 flex-1 basis-48 space-y-0.5">
                        <p className="flex flex-wrap items-center gap-2 text-sm">
                          <Link href={`/partners/${s.company.id}`} className="font-medium break-words hover:underline">
                            {s.company.name}
                          </Link>
                          {current ? (
                            <span className="inline-flex h-5 items-center rounded-full bg-primary px-2 text-xs font-medium text-primary-foreground">
                              Current
                            </span>
                          ) : null}
                        </p>
                        {s.quoted_unit_price_eur !== null || s.note ? (
                          <p className="text-xs break-words text-muted-foreground">
                            {s.quoted_unit_price_eur !== null ? (
                              <span className="tabular-nums">Quote {formatEur(s.quoted_unit_price_eur)} / unit</span>
                            ) : null}
                            {s.quoted_unit_price_eur !== null && s.note ? " · " : null}
                            {s.note}
                          </p>
                        ) : null}
                      </div>
                      {sourcing && !current ? (
                        <ActionForm action={setCurrentSupplier.bind(null, part.id, s.company.id)}>
                          <SubmitButton variant="outline" size="sm" pendingText="…">
                            Make current
                          </SubmitButton>
                        </ActionForm>
                      ) : null}
                      {editable && !current ? (
                        <ActionForm action={removeSupplier.bind(null, part.id, s.id)} confirm={`Remove ${s.company.name} from the list?`}>
                          <SubmitButton variant="ghost" size="icon-sm" aria-label={`Remove ${s.company.name}`} pendingText="…">
                            <X aria-hidden="true" />
                          </SubmitButton>
                        </ActionForm>
                      ) : null}
                      {editable ? (
                        <details className="w-full">
                          <summary className="cursor-pointer text-xs text-muted-foreground select-none">Edit</summary>
                          <ActionForm action={updateSupplier.bind(null, part.id, s.id)} className="mt-2 grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
                            <div className="space-y-1.5">
                              <Label htmlFor={`sup-quote-${s.id}`}>Quoted unit price €</Label>
                              <Input
                                id={`sup-quote-${s.id}`}
                                name="quoted_unit_price_eur"
                                inputMode="decimal"
                                defaultValue={s.quoted_unit_price_eur ?? ""}
                                placeholder="0.00"
                                autoComplete="off"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor={`sup-note-${s.id}`}>Note</Label>
                              <Input
                                id={`sup-note-${s.id}`}
                                name="note"
                                maxLength={1000}
                                defaultValue={s.note ?? ""}
                                placeholder="Lead time, contact…"
                                autoComplete="off"
                              />
                            </div>
                            <SubmitButton variant="outline" size="sm">
                              Save
                            </SubmitButton>
                          </ActionForm>
                        </details>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No suppliers listed yet.</p>
            )}
            {editable ? (
              <details>
                <summary className="cursor-pointer text-sm text-muted-foreground select-none">Add a possible supplier</summary>
                <ActionForm action={addSupplier.bind(null, part.id)} className="mt-2 grid gap-3 sm:grid-cols-2" resetOnSuccess>
                  <div className="space-y-1.5">
                    <Label htmlFor="sup-company">Company</Label>
                    <NativeSelect id="sup-company" name="company_id" defaultValue="">
                      <option value="">Pick a company…</option>
                      {companies
                        .filter((c) => !suppliers.some((s) => s.company?.id === c.id))
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sup-new">Or a new company</Label>
                    <Input id="sup-new" name="new_company" maxLength={200} placeholder="Company name…" autoComplete="off" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sup-quote">Quoted unit price € (optional)</Label>
                    <Input id="sup-quote" name="quoted_unit_price_eur" inputMode="decimal" placeholder="0.00" autoComplete="off" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sup-note">Note (optional)</Label>
                    <Input id="sup-note" name="note" maxLength={1000} placeholder="Lead time, contact…" autoComplete="off" />
                  </div>
                  <div className="sm:col-span-2">
                    <SubmitButton size="sm" pendingText="Adding…">
                      Add Supplier
                    </SubmitButton>
                  </div>
                </ActionForm>
              </details>
            ) : null}
          </section>

          {part.status === "received" || stock.length ? (
            <section aria-labelledby="stock-h" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="stock-h" className="text-lg font-semibold">
                  Inventory
                </h2>
                {part.status === "received" ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/inventory/new?part=${part.id}`}>
                      <PackagePlus aria-hidden="true" />
                      Add to Inventory
                    </Link>
                  </Button>
                ) : null}
              </div>
              {stock.length ? (
                <ul className="space-y-2 text-sm">
                  {stock.map((s) => (
                    <li key={s.id} className="flex items-center gap-2">
                      <Link href={`/inventory/${s.id}`} className="min-w-0 truncate font-medium hover:underline">
                        {s.name}
                      </Link>
                      <span className="ml-auto shrink-0 text-muted-foreground tabular-nums">
                        {formatQuantity(s.quantity)} {s.uom} in stock
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Received, not in inventory yet.</p>
              )}
            </section>
          ) : null}

          <section aria-labelledby="spec-h" className="space-y-2">
            <h2 id="spec-h" className="text-lg font-semibold">
              Spec
            </h2>
            {part.description ? (
              <p className="whitespace-pre-wrap break-words">{part.description}</p>
            ) : (
              <p className="text-sm text-muted-foreground">No spec yet.</p>
            )}
          </section>

          <section aria-labelledby="tasks-h" className="space-y-3">
            <h2 id="tasks-h" className="text-lg font-semibold">
              Needed for
            </h2>
            {tasks.length ? (
              <ul className="space-y-2 text-sm">
                {tasks.map((t) =>
                  t.task ? (
                    <li key={t.id} className="flex items-center gap-2">
                      <Link href={`/tasks/${t.task.id}`} className="min-w-0 truncate font-medium hover:underline">
                        {t.task.title}
                      </Link>
                      <StatusPill status={t.task.status} />
                      {editable ? (
                        <ActionForm action={unlinkTaskPart.bind(null, t.id)} className="ml-auto">
                          <SubmitButton variant="ghost" size="icon-sm" aria-label={`Unlink ${t.task.title}`} pendingText="…">
                            <X aria-hidden="true" />
                          </SubmitButton>
                        </ActionForm>
                      ) : null}
                    </li>
                  ) : null,
                )}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Not linked to a task.</p>
            )}
            {editable ? (
              <ActionForm action={linkTask.bind(null, part.id)} className="flex flex-wrap items-end gap-2" resetOnSuccess>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Label htmlFor="task_id">Link a task</Label>
                  <NativeSelect id="task_id" name="task_id" required defaultValue="">
                    <option value="" disabled>
                      Pick a task…
                    </option>
                    {openTasks
                      .filter((t) => !linkedTaskIds.has(t.id))
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </NativeSelect>
                </div>
                <SubmitButton variant="outline">Link</SubmitButton>
              </ActionForm>
            ) : null}
          </section>

          <section aria-labelledby="links-h" className="space-y-3">
            <h2 id="links-h" className="text-lg font-semibold">
              Links
            </h2>
            {links.length ? (
              <ul className="space-y-2 text-sm">
                {links.map((l) => (
                  <li key={l.id} className="flex items-center gap-2">
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 items-center gap-1.5 font-medium hover:underline"
                    >
                      <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
                      <span className="truncate">{linkLabel(l)}</span>
                    </a>
                    {editable ? (
                      <ActionForm action={removePartLink.bind(null, part.id, l.id)} className="ml-auto">
                        <SubmitButton variant="ghost" size="icon-sm" aria-label={`Remove link ${linkLabel(l)}`} pendingText="…">
                          <X aria-hidden="true" />
                        </SubmitButton>
                      </ActionForm>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No links. Add CAD, datasheets or supplier pages here.</p>
            )}
            {editable ? (
              <ActionForm action={addPartLink.bind(null, part.id)} className="grid gap-2 sm:grid-cols-[2fr_1fr_auto] sm:items-end" resetOnSuccess>
                <div className="space-y-1.5">
                  <Label htmlFor="link-url">Link</Label>
                  <Input id="link-url" name="url" type="url" required placeholder="https://drive.google.com/…" spellCheck={false} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="link-title">Name (optional)</Label>
                  <Input id="link-title" name="title" maxLength={300} autoComplete="off" />
                </div>
                <SubmitButton variant="outline">Add Link</SubmitButton>
              </ActionForm>
            ) : null}
          </section>
        </div>

        <aside className="space-y-8">
          <section aria-labelledby="people-h" className="space-y-3 text-sm">
            <h2 id="people-h" className="font-semibold text-muted-foreground">
              People
            </h2>
            <dl className="space-y-3">
              {[
                { label: "Requested by", person: part.requester },
                { label: "Handler", person: part.handler },
              ].map(({ label, person }) => (
                <div key={label} className="space-y-1">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd>
                    {person ? (
                      <Link href={`/people/${person.id}`} className="flex min-w-0 items-center gap-2 hover:underline">
                        <PersonAvatar person={person} size="sm" />
                        <span className="truncate">{personName(person)}</span>
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">
                        {label === "Handler" ? "Nobody yet. A parts manager can assign one." : "Former member"}
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="details-h" className="space-y-3 text-sm">
            <h2 id="details-h" className="font-semibold text-muted-foreground">
              Details
            </h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
              <dt className="text-muted-foreground">Sourcing</dt>
              <dd>{SOURCING_LABEL[part.sourcing_method]}</dd>
              <dt className="text-muted-foreground">Partner</dt>
              <dd className="min-w-0 truncate">
                {part.company ? (
                  <Link href={`/partners/${part.company.id}`} className="underline-offset-4 hover:underline">
                    {part.company.name}
                  </Link>
                ) : (
                  "–"
                )}
              </dd>
              <dt className="text-muted-foreground">Estimated</dt>
              <dd className="tabular-nums">
                <PriceLine unit={part.estimated_unit_price_eur} total={part.estimated_total_eur} quantity={part.quantity} />
              </dd>
              <dt className="text-muted-foreground">Actual</dt>
              <dd className="tabular-nums">
                <PriceLine unit={part.actual_unit_price_eur} total={part.actual_total_eur} quantity={part.quantity} />
              </dd>
              <dt className="text-muted-foreground">Paid</dt>
              <dd className="tabular-nums">
                <PriceLine unit={part.paid_unit_price_eur} total={part.paid_total_eur} quantity={part.quantity} />
              </dd>
              {part.company ? (
                <>
                  <dt className="text-muted-foreground">Partner gave</dt>
                  <dd className="font-medium tabular-nums">
                    {part.partner_value_eur !== null ? formatEur(part.partner_value_eur) : "–"}
                  </dd>
                </>
              ) : null}
              <dt className="text-muted-foreground">Expected arrival</dt>
              <dd className="tabular-nums">{part.expected_on ? formatDate(part.expected_on) : "–"}</dd>
              <dt className="text-muted-foreground">Requested</dt>
              <dd className="tabular-nums">{formatDate(part.created_at.slice(0, 10))}</dd>
            </dl>
          </section>
        </aside>
      </div>

      {editable ? (
        <details className="rounded-lg border">
          <summary className="cursor-pointer px-4 py-3 font-medium select-none">Edit Request</summary>
          <div className="space-y-6 border-t p-4">
            <ActionForm action={updatePart.bind(null, part.id)} className="space-y-4">
              <PartFields values={part} units={unitData.options} />
              <SubmitButton size="lg">Save Request</SubmitButton>
            </ActionForm>
            {deletable ? (
              <ActionForm action={deletePart.bind(null, part.id)} confirm={`Delete the request for "${part.name}"?`}>
                <SubmitButton variant="destructive" pendingText="Deleting…">
                  Delete Request
                </SubmitButton>
              </ActionForm>
            ) : (
              <p className="text-xs text-muted-foreground">
                Sourcing has started, so only a parts manager can delete this. The handler can set it to Cancelled instead.
              </p>
            )}
          </div>
        </details>
      ) : null}
    </div>
  );
}

/** "€2.50 × 4 = €10.00", or just the unit price for a single unit, or "–". */
function PriceLine({ unit, total, quantity }: { unit: number | null; total: number | null; quantity: number }) {
  if (unit === null) return <>–</>;
  if (quantity === 1) return <>{formatEur(unit)}</>;
  return (
    <>
      {formatEur(unit)} × {formatQuantity(quantity)} = {formatEur(total ?? 0)}
    </>
  );
}
