import Link from "next/link";
import { CalendarClock, Check, ExternalLink, RotateCcw } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/dates";
import { formatEur } from "@/lib/parts/meta";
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
import { deleteObligation, setObligationStatus, updateObligation } from "@/app/(app)/partners/actions";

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
}: {
  idPrefix: string;
  season: number;
  values?: ContractValues;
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
        <Input id={`${idPrefix}-start`} name="start_on" type="date" defaultValue={values.start_on ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-end`}>Ends (optional)</Label>
        <Input id={`${idPrefix}-end`} name="end_on" type="date" defaultValue={values.end_on ?? ""} />
      </div>
      <div className="hidden sm:block" />
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-cash`}>Cash (€)</Label>
        <Input id={`${idPrefix}-cash`} name="cash_value_eur" inputMode="decimal" defaultValue={eur(values.cash_value_eur)} placeholder="0" autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-kind`}>In kind (€)</Label>
        <Input id={`${idPrefix}-kind`} name="in_kind_value_eur" inputMode="decimal" defaultValue={eur(values.in_kind_value_eur)} placeholder="0" autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-drive`}>Signed contract link (optional)</Label>
        <Input id={`${idPrefix}-drive`} name="drive_url" type="url" defaultValue={values.drive_url ?? ""} placeholder="https://drive.google.com/…" spellCheck={false} />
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
        <Input id={`${idPrefix}-due`} name="due_on" type="date" defaultValue={values.due_on ?? ""} />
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
                    Cancel obligation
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
