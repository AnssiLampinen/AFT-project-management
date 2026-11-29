import { X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { DateInput } from "@/components/date-input";
import { NativeSelect } from "@/components/native-select";
import { PersonAvatar } from "@/components/person-avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/dates";
import { formatEur, formatQuantity } from "@/lib/parts/meta";
import { personName } from "@/lib/people";
import type { CostItem, TaskBudget, TimeEntry } from "@/lib/tasks/budget";
import { addCostItem, deleteCostItem, deleteTimeEntry, logHours, updateCostItem, updateTimeEntry } from "@/app/(app)/tasks/actions";

const hoursFmt = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
const h = (n: number) => `${hoursFmt.format(n)} h`;

/**
 * Hours and money spent on a task: estimates against the cumulative hours logged, and the
 * task's cost list. Linked part requests count with their own prices. Who worked when is
 * private: members see their own entries, task managers see everyone's.
 */
export function TaskBudgetSection({
  taskId,
  budget,
  editable,
  managesTasks,
  me,
  people,
  today,
}: {
  taskId: string;
  budget: TaskBudget;
  /** Task editors keep the cost list. */
  editable: boolean;
  /** Task managers see the whole time log and log or fix hours for anyone. */
  managesTasks: boolean;
  me: string;
  /** Members to log hours for (task managers only). */
  people: { id: string; full_name: string; display_name: string | null }[];
  today: string;
}) {
  const { own, total, hasSubtasks } = budget;
  const rows: [string, string, string][] = [
    ["Hours", own.estimatedHours ? h(own.estimatedHours) : "–", h(own.hours)],
    ["Cost", own.estimatedCost ? formatEur(own.estimatedCost) : "–", formatEur(own.actualCost)],
  ];
  if (hasSubtasks) {
    rows.push(
      ["Hours with subtasks", total.estimatedHours ? h(total.estimatedHours) : "–", h(total.hours)],
      ["Cost with subtasks", total.estimatedCost ? formatEur(total.estimatedCost) : "–", formatEur(total.actualCost)],
    );
  }

  return (
    <section aria-labelledby="budget-h" className="space-y-4">
      <h2 id="budget-h" className="text-lg font-semibold">
        Hours &amp; Budget
      </h2>

      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th scope="col" className="pb-1 font-medium">
              <span className="sr-only">Measure</span>
            </th>
            <th scope="col" className="pb-1 text-right font-medium">
              Estimated
            </th>
            <th scope="col" className="pb-1 text-right font-medium">
              Actual
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map(([label, est, act]) => (
            <tr key={label}>
              <th scope="row" className="py-1.5 text-left font-normal text-muted-foreground">
                {label}
              </th>
              <td className="py-1.5 text-right tabular-nums">{est}</td>
              <td className="py-1.5 text-right font-medium tabular-nums">{act}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground">
        Cost includes the part requests linked to the task (what we paid; nothing for parts a partner gave in kind). Set the
        estimated hours in Edit Task.
      </p>

      {managesTasks && budget.byPerson.length ? (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Who{hasSubtasks ? " (with subtasks)" : ""}</h3>
          <ul className="flex flex-wrap gap-2">
            {budget.byPerson.map((r) => (
              <li key={r.personId} className="flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm">
                {r.person ? <PersonAvatar person={r.person} size="sm" /> : null}
                <span>{r.person ? personName(r.person) : "Former member"}</span>
                <span className="text-muted-foreground tabular-nums">{h(r.hours)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="space-y-2">
        <h3 className="text-sm font-medium">{managesTasks ? "Time log" : "Your hours"}</h3>
        {managesTasks ? null : (
          <p className="text-xs text-muted-foreground">Only you and task managers see your entries; everyone sees the total.</p>
        )}
        <details className="rounded-lg border">
          <summary className="cursor-pointer px-3 py-2 text-sm font-medium select-none">Log Hours</summary>
          <ActionForm
            action={logHours.bind(null, taskId)}
            className="grid gap-3 border-t p-3 sm:grid-cols-[10rem_7rem_1fr]"
            resetOnSuccess
          >
            <div className="space-y-1.5">
              <Label htmlFor="te-date">Date</Label>
              <DateInput id="te-date" name="worked_on" required defaultValue={today} max={today} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="te-hours">Hours</Label>
              <Input id="te-hours" name="hours" required inputMode="decimal" placeholder="e.g. 2.5…" autoComplete="off" />
            </div>
            {managesTasks ? (
              <div className="space-y-1.5">
                <Label htmlFor="te-person">Who</Label>
                <NativeSelect id="te-person" name="person_id" defaultValue={me}>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {personName(p)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ) : null}
            <div className="space-y-1.5 sm:col-span-full">
              <Label htmlFor="te-note">What was done (optional)</Label>
              <Input id="te-note" name="note" maxLength={500} placeholder="e.g. CAD of the mounting plate…" autoComplete="off" />
            </div>
            <div className="sm:col-span-full">
              <SubmitButton size="sm" pendingText="Logging…">
                Log Hours
              </SubmitButton>
            </div>
          </ActionForm>
        </details>
        {budget.entries.length ? (
          <ul className="divide-y rounded-lg border">
            {budget.entries.map((e) => (
              <EntryRow key={e.id} taskId={taskId} entry={e} showWho={managesTasks} canEdit={managesTasks || e.person_id === me} today={today} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{managesTasks ? "No hours logged on this task." : "You haven't logged hours here."}</p>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-medium">Other costs</h3>
        {budget.items.length ? (
          <ul className="divide-y rounded-lg border">
            {budget.items.map((i) => (
              <li key={i.id} className="space-y-1 px-3 py-2">
                <div className="flex items-baseline gap-3 text-sm">
                  <span className="min-w-0 flex-1 break-words">
                    <span className="font-medium">{i.name}</span>
                    {i.quantity !== 1 ? (
                      <span className="text-muted-foreground tabular-nums"> × {formatQuantity(i.quantity)}</span>
                    ) : null}
                    {i.notes ? <span className="block text-xs text-muted-foreground">{i.notes}</span> : null}
                  </span>
                  <span className="shrink-0 text-right text-xs leading-tight tabular-nums">
                    <span className="block text-muted-foreground">est. {i.estimated_total_eur !== null ? formatEur(i.estimated_total_eur) : "–"}</span>
                    <span className="block text-sm font-medium">{i.actual_total_eur !== null ? formatEur(i.actual_total_eur) : "–"}</span>
                  </span>
                  {editable ? (
                    <ActionForm action={deleteCostItem.bind(null, taskId, i.id)} confirm={`Remove ${i.name}?`}>
                      <SubmitButton variant="ghost" size="icon-xs" aria-label={`Remove ${i.name}`} pendingText="…">
                        <X aria-hidden="true" />
                      </SubmitButton>
                    </ActionForm>
                  ) : null}
                </div>
                {editable ? (
                  <details>
                    <summary className="cursor-pointer text-xs text-muted-foreground select-none">Edit</summary>
                    <ActionForm action={updateCostItem.bind(null, taskId, i.id)} className="mt-2 space-y-3">
                      <CostFields idPrefix={i.id} item={i} />
                      <SubmitButton variant="outline" size="sm">
                        Save
                      </SubmitButton>
                    </ActionForm>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No other costs.</p>
        )}
        {editable ? (
          <details className="rounded-lg border">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium select-none">Add Cost</summary>
            <ActionForm action={addCostItem.bind(null, taskId)} className="space-y-3 border-t p-3" resetOnSuccess>
              <CostFields idPrefix="new-cost" />
              <SubmitButton size="sm" pendingText="Adding…">
                Add Cost
              </SubmitButton>
            </ActionForm>
          </details>
        ) : null}
      </div>
    </section>
  );
}

function CostFields({ idPrefix, item }: { idPrefix: string; item?: CostItem }) {
  const id = (n: string) => `${idPrefix}-${n}`;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={id("name")}>Item</Label>
        <Input
          id={id("name")}
          name="name"
          required
          maxLength={200}
          defaultValue={item?.name}
          placeholder="e.g. Shipping, waterjet cutting…"
          autoComplete="off"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("qty")}>Quantity</Label>
        <Input id={id("qty")} name="quantity" required inputMode="decimal" defaultValue={item?.quantity ?? 1} autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("est")}>Estimated unit price € (optional)</Label>
        <Input
          id={id("est")}
          name="estimated_unit_price_eur"
          inputMode="decimal"
          defaultValue={item?.estimated_unit_price_eur ?? ""}
          placeholder="0.00"
          autoComplete="off"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("act")}>Actual unit price € (optional)</Label>
        <Input
          id={id("act")}
          name="actual_unit_price_eur"
          inputMode="decimal"
          defaultValue={item?.actual_unit_price_eur ?? ""}
          placeholder="0.00"
          autoComplete="off"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("notes")}>Note (optional)</Label>
        <Input id={id("notes")} name="notes" maxLength={1000} defaultValue={item?.notes ?? ""} autoComplete="off" />
      </div>
    </div>
  );
}

function EntryRow({
  taskId,
  entry: e,
  showWho,
  canEdit,
  today,
}: {
  taskId: string;
  entry: TimeEntry;
  showWho: boolean;
  canEdit: boolean;
  today: string;
}) {
  return (
    <li className="space-y-1 px-3 py-2 text-sm">
      <div className="flex items-baseline gap-3">
        <span className="w-24 shrink-0 text-muted-foreground tabular-nums">{formatDate(e.worked_on)}</span>
        <span className="min-w-0 flex-1 break-words">
          {showWho ? <span className="font-medium">{e.person ? personName(e.person) : "Former member"}</span> : null}
          {showWho && e.note ? <span className="text-muted-foreground"> · </span> : null}
          {e.note ? <span className="text-muted-foreground">{e.note}</span> : null}
        </span>
        <span className="shrink-0 tabular-nums">{h(e.hours)}</span>
        {canEdit ? (
          <ActionForm action={deleteTimeEntry.bind(null, taskId, e.id)} confirm="Delete this entry?">
            <SubmitButton variant="ghost" size="icon-xs" aria-label={`Delete ${h(e.hours)} on ${formatDate(e.worked_on)}`} pendingText="…">
              <X aria-hidden="true" />
            </SubmitButton>
          </ActionForm>
        ) : null}
      </div>
      {canEdit ? (
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground select-none">Edit</summary>
          <ActionForm
            action={updateTimeEntry.bind(null, taskId, e.id)}
            className="mt-2 grid gap-3 sm:grid-cols-[10rem_7rem_1fr_auto] sm:items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor={`te-date-${e.id}`}>Date</Label>
              <DateInput id={`te-date-${e.id}`} name="worked_on" required defaultValue={e.worked_on} max={today} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`te-hours-${e.id}`}>Hours</Label>
              <Input id={`te-hours-${e.id}`} name="hours" required inputMode="decimal" defaultValue={e.hours} autoComplete="off" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`te-note-${e.id}`}>Note</Label>
              <Input id={`te-note-${e.id}`} name="note" maxLength={500} defaultValue={e.note ?? ""} autoComplete="off" />
            </div>
            <SubmitButton variant="outline" size="sm">
              Save
            </SubmitButton>
          </ActionForm>
        </details>
      ) : null}
    </li>
  );
}
