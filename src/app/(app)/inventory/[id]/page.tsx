import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, MapPin } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { ItemFields } from "@/components/inventory/item-fields";
import { NativeSelect } from "@/components/native-select";
import { PersonAvatar } from "@/components/person-avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { can, getMember } from "@/lib/auth/session";
import {
  RECORD_ACTIONS,
  RECORD_LABEL,
  REASON_LABEL,
  borrowedBalances,
  isLow,
} from "@/lib/inventory/meta";
import { canEditItem, fetchCategories } from "@/lib/inventory/queries";
import { check } from "@/lib/org/queries";
import { formatQuantity } from "@/lib/parts/meta";
import { personName } from "@/lib/people";
import { uuid } from "@/lib/schemas";
import { PERSON_COLUMNS, fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { deleteItem, recordMovement, updateItem } from "../actions";

export const metadata: Metadata = { title: "Inventory Item" };

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Helsinki",
});

export default async function ItemPage({ params }: PageProps<"/inventory/[id]">) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [member, item, movements, openTasks, partners] = await Promise.all([
    getMember(),
    supabase
      .from("inventory_items")
      .select(
        `*, unit:units(id, name), part:part_requests(id, name),
         creator:people!inventory_items_created_by_fkey(${PERSON_COLUMNS})`,
      )
      .eq("id", id)
      .maybeSingle()
      .then(check),
    supabase
      .from("inventory_movements")
      .select(`id, delta, reason, note, created_at, person_id, person:people(${PERSON_COLUMNS}), task:tasks(id, title)`)
      .eq("item_id", id)
      .order("created_at", { ascending: false })
      .limit(500)
      .then(check),
    supabase
      .from("tasks")
      .select("id, title")
      .not("status", "in", "(done,cancelled)")
      .order("title")
      .limit(500)
      .then(check),
    // Partners this came from in kind (company only; prices stay private).
    supabase.rpc("inventory_item_partners", { p_item_id: id }).then(check),
  ]);
  if (!item) notFound();

  const me = member.person.id;
  const editable = canEditItem(item, me, can(member, "manage_parts"));
  const low = isLow(item);
  const people = new Map(movements.flatMap((m) => (m.person ? [[m.person.id, m.person] as const] : [])));
  const borrowed = [...borrowedBalances(movements)].map(([personId, qty]) => ({ person: people.get(personId), qty }));
  const [unitData, categories] = editable
    ? await Promise.all([fetchUnitOptions(supabase), fetchCategories(supabase)])
    : [{ options: [] }, []];

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/inventory" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Inventory
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight break-words">{item.name}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {item.category ? (
            <Link href={`/inventory?category=${encodeURIComponent(item.category)}`} className="hover:underline">
              {item.category}
            </Link>
          ) : null}
          {item.location ? (
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden="true" className="size-4" />
              {item.location}
            </span>
          ) : null}
          <span>{item.unit ? item.unit.name : "Shared"}</span>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="stock-h" className="space-y-4 rounded-lg border p-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 id="stock-h" className="text-sm font-medium text-muted-foreground">
                  In stock
                </h2>
                <p className={cn("text-3xl font-semibold tabular-nums", low && "text-destructive")}>
                  {formatQuantity(item.quantity)} <span className="text-base font-normal">{item.uom}</span>
                </p>
              </div>
              {item.min_quantity !== null ? (
                <p className={cn("text-sm", low ? "font-medium text-destructive" : "text-muted-foreground")}>
                  {low ? "Low stock · " : null}low below {formatQuantity(item.min_quantity)}
                </p>
              ) : null}
            </div>

            <ActionForm action={recordMovement.bind(null, item.id)} className="space-y-4" resetOnSuccess>
              <fieldset className="space-y-1.5">
                <legend className="text-sm font-medium">What happened?</legend>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                  {RECORD_ACTIONS.map((a, i) => (
                    <label
                      key={a}
                      className="flex min-h-10 cursor-pointer items-center justify-center rounded-md border px-2 text-center text-sm font-medium has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                    >
                      <input type="radio" name="action" value={a} defaultChecked={i === 0} className="sr-only" />
                      {RECORD_LABEL[a]}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
                <div className="space-y-1.5">
                  <Label htmlFor="amount">Amount ({item.uom})</Label>
                  <Input id="amount" name="amount" required inputMode="decimal" defaultValue="1" autoComplete="off" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="task_id">For task (optional)</Label>
                  <NativeSelect id="task_id" name="task_id" defaultValue="">
                    <option value="">No task</option>
                    {openTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="note">Note (optional)</Label>
                <Input id="note" name="note" maxLength={1000} autoComplete="off" placeholder="e.g. Taken to the test track…" />
              </div>
              <p className="text-xs text-muted-foreground">
                For “Set count”, enter the total you counted on the shelf.
              </p>
              <SubmitButton pendingText="Saving…">Save</SubmitButton>
            </ActionForm>
          </section>

          <section aria-labelledby="history-h" className="space-y-3">
            <h2 id="history-h" className="text-lg font-semibold">
              History
            </h2>
            {movements.length ? (
              <ol className="divide-y rounded-lg border text-sm">
                {movements.map((m) => (
                  <li key={m.id} className="flex gap-3 px-3 py-2.5">
                    {m.person ? <PersonAvatar person={m.person} size="sm" className="mt-0.5" /> : null}
                    <div className="min-w-0 flex-1">
                      <p>
                        <span className="font-medium">{m.person ? personName(m.person) : "Former member"}</span>{" "}
                        <span className="text-muted-foreground">{REASON_LABEL[m.reason].toLowerCase()}</span>
                        {m.task ? (
                          <>
                            {" "}
                            for{" "}
                            <Link href={`/tasks/${m.task.id}`} className="hover:underline">
                              {m.task.title}
                            </Link>
                          </>
                        ) : null}
                      </p>
                      {m.note ? <p className="break-words text-muted-foreground">{m.note}</p> : null}
                      <time dateTime={m.created_at} className="text-xs text-muted-foreground tabular-nums">
                        {timeFmt.format(new Date(m.created_at))}
                      </time>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 font-medium tabular-nums",
                        m.delta > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground",
                      )}
                    >
                      {m.delta > 0 ? "+" : "−"}
                      {formatQuantity(Math.abs(m.delta))}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">No movements yet.</p>
            )}
          </section>
        </div>

        <aside className="space-y-8">
          <section aria-labelledby="borrowed-h" className="space-y-3 text-sm">
            <h2 id="borrowed-h" className="font-semibold text-muted-foreground">
              Borrowed by
            </h2>
            {borrowed.length ? (
              <ul className="space-y-2">
                {borrowed.map(({ person, qty }, i) => (
                  <li key={person?.id ?? i} className="flex items-center gap-2">
                    {person ? (
                      <Link href={`/people/${person.id}`} className="flex min-w-0 flex-1 items-center gap-2 hover:underline">
                        <PersonAvatar person={person} size="sm" />
                        <span className="truncate">{personName(person)}</span>
                      </Link>
                    ) : (
                      <span className="flex-1 text-muted-foreground">Former member</span>
                    )}
                    <span className="tabular-nums">
                      {formatQuantity(qty)} {item.uom}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">Nobody has any out.</p>
            )}
          </section>

          <section aria-labelledby="details-h" className="space-y-3 text-sm">
            <h2 id="details-h" className="font-semibold text-muted-foreground">
              Details
            </h2>
            {item.description ? <p className="whitespace-pre-wrap break-words">{item.description}</p> : null}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
              {item.link_url ? (
                <>
                  <dt className="text-muted-foreground">Spec</dt>
                  <dd className="min-w-0">
                    <a
                      href={item.link_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-full items-center gap-1 hover:underline"
                    >
                      <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                      <span className="truncate">Open link</span>
                    </a>
                  </dd>
                </>
              ) : null}
              {item.part ? (
                <>
                  <dt className="text-muted-foreground">From</dt>
                  <dd className="min-w-0 truncate">
                    <Link href={`/parts/${item.part.id}`} className="hover:underline">
                      {item.part.name}
                    </Link>
                  </dd>
                </>
              ) : null}
              {partners.length ? (
                <>
                  <dt className="text-muted-foreground">In kind from</dt>
                  <dd className="min-w-0">
                    {partners.map((p, i) => (
                      <span key={p.company_id}>
                        {i > 0 ? ", " : null}
                        <Link href={`/partners/${p.company_id}`} className="hover:underline">
                          {p.company_name}
                        </Link>
                      </span>
                    ))}
                  </dd>
                </>
              ) : null}
              <dt className="text-muted-foreground">Added by</dt>
              <dd className="min-w-0 truncate">{item.creator ? personName(item.creator) : "–"}</dd>
            </dl>
          </section>
        </aside>
      </div>

      {editable ? (
        <details className="rounded-lg border">
          <summary className="cursor-pointer px-4 py-3 font-medium select-none">Edit Item</summary>
          <div className="space-y-6 border-t p-4">
            <ActionForm action={updateItem.bind(null, item.id)} className="space-y-4">
              <ItemFields values={item} units={unitData.options} categories={categories} />
              <SubmitButton size="lg">Save Item</SubmitButton>
            </ActionForm>
            <ActionForm
              action={deleteItem.bind(null, item.id)}
              confirm={`Delete "${item.name}" and its stock history? This cannot be undone.`}
            >
              <SubmitButton variant="destructive" pendingText="Deleting…">
                Delete Item
              </SubmitButton>
            </ActionForm>
          </div>
        </details>
      ) : null}
    </div>
  );
}
