import Link from "next/link";
import { Boxes, CalendarClock, Check, ExternalLink, RotateCcw } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/dates";
import { PART_STATUS_LABEL, formatEur, type PartStatus } from "@/lib/parts/meta";
import {
  CONTRACT_STATUS_LABEL,
  CONTRACT_STATUS_TONE,
  OBLIGATION_STATUS_LABEL,
  TIER_LABEL,
  TIER_ORDER,
  seasonChoices,
  seasonLabel,
  type ContractStatus,
  type ObligationStatus,
  type PartnerTier,
} from "@/lib/partners/meta";
import { personName } from "@/lib/people";
import { Constants } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { DateInput } from "@/components/date-input";
import {
  addContractItem,
  deleteContractItem,
  deleteObligation,
  setObligationStatus,
  updateContractItem,
  updateObligation,
} from "@/app/(app)/partners/actions";

type PersonOption = { id: string; full_name: string; display_name: string | null };

export function ContractStatusPill({ status }: { status: ContractStatus }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap",
        CONTRACT_STATUS_TONE[status],
      )}
    >
      {CONTRACT_STATUS_LABEL[status]}
    </span>
  );
}

export type ContractValues = {
  season_start_year?: number;
  tier?: PartnerTier;
  status?: ContractStatus;
  start_on?: string | null;
  end_on?: string | null;
  cash_value_eur?: number;
  in_kind_value_eur?: number;
  drive_url?: string | null;
  notes?: string | null;
};

export function ContractFields({
  idPrefix,
  season,
  values = {},
  hasItems = false,
}: {
  idPrefix: string;
  season: number;
  values?: ContractValues;
  /** In-kind value comes from the item list, so it isn't typed in. */
  hasItems?: boolean;
}) {
  const seasons = seasonChoices(season);
  if (values.season_start_year && !seasons.includes(values.season_start_year)) seasons.unshift(values.season_start_year);
  const eur = (v: number | undefined) => (v ? String(v) : "");
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-season`}>Season</Label>
        <NativeSelect id={`${idPrefix}-season`} name="season_start_year" defaultValue={values.season_start_year ?? season}>
          {seasons.map((s) => (
            <option key={s} value={s}>
              {seasonLabel(s)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-tier`}>Tier</Label>
        <NativeSelect id={`${idPrefix}-tier`} name="tier" defaultValue={values.tier ?? "bronze"}>
          {TIER_ORDER.map((t) => (
            <option key={t} value={t}>
              {TIER_LABEL[t]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-status`}>Status</Label>
        <NativeSelect id={`${idPrefix}-status`} name="status" defaultValue={values.status ?? "draft"}>
          {Constants.public.Enums.contract_status.map((s) => (
            <option key={s} value={s}>
              {CONTRACT_STATUS_LABEL[s]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-start`}>Starts (optional)</Label>
        <DateInput id={`${idPrefix}-start`} name="start_on" defaultValue={values.start_on ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-end`}>Ends (optional)</Label>
        <DateInput id={`${idPrefix}-end`} name="end_on" defaultValue={values.end_on ?? ""} />
      </div>
      <div className="hidden sm:block" />
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-cash`}>Cash (€)</Label>
        <Input id={`${idPrefix}-cash`} name="cash_value_eur" inputMode="decimal" defaultValue={eur(values.cash_value_eur)} placeholder="0" autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-kind`}>In kind (€)</Label>
        {hasItems ? (
          <>
            <Input
              autoComplete="off"
              id={`${idPrefix}-kind`}
              value={formatEur(values.in_kind_value_eur ?? 0)}
              readOnly
              aria-describedby={`${idPrefix}-kind-hint`}
              className="bg-muted tabular-nums"
            />
            <p id={`${idPrefix}-kind-hint`} className="text-xs text-muted-foreground">
              Sum of the in-kind items.
            </p>
          </>
        ) : (
          <Input id={`${idPrefix}-kind`} name="in_kind_value_eur" inputMode="decimal" defaultValue={eur(values.in_kind_value_eur)} placeholder="0" autoComplete="off" />
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-drive`}>Contract in Drive (optional)</Label>
        <Input id={`${idPrefix}-drive`} name="drive_url" type="url" defaultValue={values.drive_url ?? ""} placeholder="https://drive.google.com/…" spellCheck={false} autoComplete="off" />
      </div>
      <div className="space-y-1.5 sm:col-span-3">
        <Label htmlFor={`${idPrefix}-notes`}>Notes (optional)</Label>
        <Textarea id={`${idPrefix}-notes`} name="notes" rows={2} maxLength={10000} defaultValue={values.notes ?? ""} />
      </div>
    </div>
  );
}

export function ObligationFields({
  idPrefix,
  people,
  values = {},
}: {
  idPrefix: string;
  people: PersonOption[];
  values?: { title?: string; description?: string | null; due_on?: string | null; responsible_id?: string | null };
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-title`}>What we owe</Label>
        <Input
          id={`${idPrefix}-title`}
          name="title"
          required
          maxLength={300}
          defaultValue={values.title}
          placeholder="e.g. Logo on the car, recruiting post…"
          autoComplete="off"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-due`}>Due (optional)</Label>
        <DateInput id={`${idPrefix}-due`} name="due_on" defaultValue={values.due_on ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-responsible`}>Responsible (optional)</Label>
        <NativeSelect id={`${idPrefix}-responsible`} name="responsible_id" defaultValue={values.responsible_id ?? ""}>
          <option value="">Nobody yet</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {personName(p)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-description`}>Details (optional)</Label>
        <Textarea id={`${idPrefix}-description`} name="description" rows={2} maxLength={5000} defaultValue={values.description ?? ""} />
      </div>
    </div>
  );
}

export type ObligationView = {
  id: string;
  title: string;
  description: string | null;
  due_on: string | null;
  status: ObligationStatus;
  responsible: { id: string; full_name: string; display_name: string | null } | null;
};

/** One obligation with done/reopen for the responsible person and editors, edit/remove for editors. */
export function ObligationItem({
  obligation: o,
  companyId,
  company,
  today,
  canAct,
  canEdit,
  people = [],
  highlight = false,
}: {
  obligation: ObligationView;
  companyId: string;
  /** Show the company name (obligations page). */
  company?: string;
  today: string;
  canAct: boolean;
  canEdit: boolean;
  people?: PersonOption[];
  highlight?: boolean;
}) {
  const late = o.status === "todo" && !!o.due_on && o.due_on < today;
  return (
    <li id={`obligation-${o.id}`} className={cn("space-y-1 px-3 py-3", highlight && "bg-primary/5 ring-2 ring-primary/40 ring-inset")}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 space-y-0.5">
          {company ? (
            <Link href={`/partners/${companyId}`} className="text-xs text-muted-foreground hover:underline">
              {company}
            </Link>
          ) : null}
          <p className={cn("text-sm font-medium break-words", o.status !== "todo" && "text-muted-foreground line-through")}>{o.title}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {o.due_on ? (
              <span className={cn("inline-flex items-center gap-1 tabular-nums", late && "font-medium text-destructive")}>
                <CalendarClock aria-hidden="true" className="size-3.5" />
                {late ? "Overdue · " : "Due "}
                {formatDate(o.due_on)}
              </span>
            ) : null}
            <span>{o.responsible ? personName(o.responsible) : "Nobody responsible"}</span>
            {o.status !== "todo" ? <span>{OBLIGATION_STATUS_LABEL[o.status]}</span> : null}
          </div>
          {o.description ? <p className="text-sm whitespace-pre-wrap break-words text-muted-foreground">{o.description}</p> : null}
        </div>
        {canAct ? (
          o.status === "todo" ? (
            <ActionForm action={setObligationStatus.bind(null, companyId, o.id, "done")}>
              <SubmitButton variant="outline" size="sm" pendingText="…">
                <Check aria-hidden="true" />
                Done
              </SubmitButton>
            </ActionForm>
          ) : (
            <ActionForm action={setObligationStatus.bind(null, companyId, o.id, "todo")}>
              <SubmitButton variant="ghost" size="sm" pendingText="…">
                <RotateCcw aria-hidden="true" />
                Reopen
              </SubmitButton>
            </ActionForm>
          )
        ) : null}
      </div>
      {canEdit ? (
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground select-none">Edit</summary>
          <div className="mt-2 space-y-3">
            <ActionForm action={updateObligation.bind(null, companyId, o.id)} className="space-y-3">
              <ObligationFields idPrefix={`obl-${o.id}`} people={people} values={{ ...o, responsible_id: o.responsible?.id ?? null }} />
              <SubmitButton variant="outline" size="sm">
                Save
              </SubmitButton>
            </ActionForm>
            <div className="flex flex-wrap gap-3">
              {o.status === "todo" ? (
                <ActionForm action={setObligationStatus.bind(null, companyId, o.id, "cancelled")}>
                  <SubmitButton variant="link" size="sm" className="h-auto px-0 text-muted-foreground" pendingText="…">
                    Cancel Obligation
                  </SubmitButton>
                </ActionForm>
              ) : null}
              <ActionForm action={deleteObligation.bind(null, companyId, o.id)} confirm={`Remove “${o.title}”?`}>
                <SubmitButton variant="link" size="sm" className="h-auto px-0 text-destructive" pendingText="…">
                  Remove
                </SubmitButton>
              </ActionForm>
            </div>
          </div>
        </details>
      ) : null}
    </li>
  );
}

export function ContractSummary({
  contract: c,
}: {
  contract: {
    season_start_year: number;
    tier: PartnerTier;
    status: ContractStatus;
    start_on: string | null;
    end_on: string | null;
    cash_value_eur: number;
    in_kind_value_eur: number;
    drive_url: string | null;
  };
}) {
  return (
    <div className="space-y-1">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-medium">
          {seasonLabel(c.season_start_year)} · {TIER_LABEL[c.tier]}
        </span>
        <ContractStatusPill status={c.status} />
      </p>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground tabular-nums">
        <span>Cash {formatEur(c.cash_value_eur)}</span>
        <span>In kind {formatEur(c.in_kind_value_eur)}</span>
        {c.start_on || c.end_on ? (
          <span>
            {c.start_on ? formatDate(c.start_on) : "…"} – {c.end_on ? formatDate(c.end_on) : "…"}
          </span>
        ) : null}
        {c.drive_url ? (
          <a
            href={c.drive_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
          >
            <ExternalLink aria-hidden="true" className="size-3.5" />
            Contract
          </a>
        ) : null}
      </p>
    </div>
  );
}

export type ContractItemView = {
  id: string;
  name: string;
  unit_price_eur: number;
  quantity: number;
  total_eur: number | null;
  notes: string | null;
  inventory: { id: string; name: string; quantity: number; uom: string } | null;
};

type InventoryChoice = { id: string; name: string; uom: string; location: string | null };

/** A part request this partner supplies in kind (sourcing method "partner in kind"). */
export type InKindPart = {
  id: string;
  name: string;
  quantity: number;
  status: PartStatus;
  partner_value_eur: number | null;
  estimated_total_eur: number | null;
};

/** What the partner gave for an in-kind part: computed from the prices, else the estimate. */
const partValue = (p: InKindPart) => p.partner_value_eur ?? p.estimated_total_eur ?? 0;

const qty = new Intl.NumberFormat("en-FI", { maximumFractionDigits: 3 });

function ItemFields({
  idPrefix,
  inventory,
  values = {},
}: {
  idPrefix: string;
  inventory: InventoryChoice[];
  values?: Partial<ContractItemView>;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-name`}>Item</Label>
        <Input
          id={`${idPrefix}-name`}
          name="name"
          required
          maxLength={300}
          defaultValue={values.name}
          placeholder="e.g. Battery cells, CNC machining hours…"
          autoComplete="off"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-price`}>Unit price (€)</Label>
        <Input
          id={`${idPrefix}-price`}
          name="unit_price_eur"
          inputMode="decimal"
          defaultValue={values.unit_price_eur ? String(values.unit_price_eur) : ""}
          placeholder="0"
          autoComplete="off"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-qty`}>Count</Label>
        <Input
          id={`${idPrefix}-qty`}
          name="quantity"
          inputMode="decimal"
          required
          defaultValue={values.quantity !== undefined ? String(values.quantity) : "1"}
          autoComplete="off"
        />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-inventory`}>Inventory item (optional)</Label>
        <NativeSelect id={`${idPrefix}-inventory`} name="inventory_item_id" defaultValue={values.inventory?.id ?? ""}>
          <option value="">Not in inventory</option>
          {inventory.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
              {i.location ? ` · ${i.location}` : ""}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-notes`}>Notes (optional)</Label>
        <Input id={`${idPrefix}-notes`} name="notes" maxLength={2000} defaultValue={values.notes ?? ""} autoComplete="off" />
      </div>
    </div>
  );
}

/**
 * What the partner gives in kind: contract items (estimated unit price, count, total) and
 * part requests sourced from them in kind during the contract's season.
 */
export function ContractItems({
  companyId,
  contractId,
  items,
  parts = [],
  canEdit,
  inventory = [],
}: {
  companyId: string;
  contractId: string;
  items: ContractItemView[];
  /** In-kind part requests from this partner in the contract's season. */
  parts?: InKindPart[];
  canEdit: boolean;
  /** Inventory items editors can link to. */
  inventory?: InventoryChoice[];
}) {
  if (!items.length && !parts.length && !canEdit) return null;
  const itemsTotal = items.reduce((sum, i) => sum + (i.total_eur ?? 0), 0);
  const total = Math.round((itemsTotal + parts.reduce((sum, p) => sum + partValue(p), 0)) * 100) / 100;
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">
        In-kind items{" "}
        {items.length || parts.length ? (
          <span className="font-normal text-muted-foreground tabular-nums">({formatEur(total)})</span>
        ) : null}
      </h3>
      {items.length || parts.length ? (
        <ul className="divide-y rounded-md border">
          {items.map((i) => (
            <li key={i.id} className="space-y-1 px-3 py-2">
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium break-words">{i.name}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {qty.format(i.quantity)} × {formatEur(i.unit_price_eur)}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-medium tabular-nums">{formatEur(i.total_eur ?? 0)}</span>
              </div>
              {i.inventory ? (
                <Link
                  href={`/inventory/${i.inventory.id}`}
                  className="inline-flex max-w-full items-center gap-1 text-xs text-primary underline-offset-4 hover:underline"
                >
                  <Boxes aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="truncate">
                    In inventory: {i.inventory.name} · {qty.format(i.inventory.quantity)} {i.inventory.uom} in stock
                  </span>
                </Link>
              ) : (
                <p className="text-xs text-muted-foreground">Not linked to inventory</p>
              )}
              {i.notes ? <p className="text-xs break-words text-muted-foreground">{i.notes}</p> : null}
              {canEdit ? (
                <details>
                  <summary className="cursor-pointer text-xs text-muted-foreground select-none">Edit</summary>
                  <div className="mt-2 space-y-3">
                    <ActionForm action={updateContractItem.bind(null, companyId, i.id)} className="space-y-3">
                      <ItemFields idPrefix={`item-${i.id}`} inventory={inventory} values={i} />
                      <SubmitButton variant="outline" size="sm">
                        Save
                      </SubmitButton>
                    </ActionForm>
                    <ActionForm action={deleteContractItem.bind(null, companyId, i.id)} confirm={`Remove “${i.name}”?`}>
                      <SubmitButton variant="link" size="sm" className="h-auto px-0 text-destructive" pendingText="…">
                        Remove
                      </SubmitButton>
                    </ActionForm>
                  </div>
                </details>
              ) : null}
            </li>
          ))}
          {parts.length ? (
            <li className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">From part requests</li>
          ) : null}
          {parts.map((p) => (
            <li key={p.id}>
              <Link href={`/parts/${p.id}`} className="flex items-baseline justify-between gap-3 px-3 py-2 hover:bg-muted/50">
                <span className="min-w-0 space-y-0.5">
                  <span className="block text-sm font-medium break-words">
                    {p.name}
                    {p.quantity !== 1 ? (
                      <span className="ml-1.5 font-normal text-muted-foreground tabular-nums">× {qty.format(p.quantity)}</span>
                    ) : null}
                  </span>
                  <span className="block text-xs text-muted-foreground">{PART_STATUS_LABEL[p.status]}</span>
                </span>
                <span className="shrink-0 text-sm font-medium tabular-nums">
                  {p.partner_value_eur === null && p.estimated_total_eur !== null ? (
                    <span className="mr-1 text-xs font-normal text-muted-foreground">est.</span>
                  ) : null}
                  {p.partner_value_eur === null && p.estimated_total_eur === null ? "–" : formatEur(partValue(p))}
                </span>
              </Link>
            </li>
          ))}
          <li className="flex items-baseline justify-between gap-3 bg-muted/50 px-3 py-2 text-sm font-semibold">
            <span>Total in kind</span>
            <span className="tabular-nums">{formatEur(total)}</span>
          </li>
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No items listed. The in-kind value is entered on the contract.</p>
      )}
      {canEdit ? (
        <details>
          <summary className="cursor-pointer text-sm text-muted-foreground select-none">Add Item</summary>
          <ActionForm action={addContractItem.bind(null, companyId, contractId)} className="mt-2 space-y-3" resetOnSuccess>
            <ItemFields idPrefix={`new-item-${contractId}`} inventory={inventory} />
            <p className="text-xs text-muted-foreground">
              Not in inventory yet?{" "}
              <Link href="/inventory/new" className="underline underline-offset-4">
                Add it to inventory
              </Link>{" "}
              first, then link it here.
            </p>
            <SubmitButton size="sm" pendingText="Adding…">
              Add Item
            </SubmitButton>
          </ActionForm>
        </details>
      ) : null}
    </div>
  );
}
