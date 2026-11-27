import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { MilestoneFields } from "@/components/tasks/milestone-fields";
import { ProgressBar } from "@/components/tasks/task-bits";
import { getMember } from "@/lib/auth/session";
import { formatDate } from "@/lib/dates";
import { check } from "@/lib/org/queries";
import { personName } from "@/lib/people";
import { MILESTONE_STATUS_LABEL } from "@/lib/tasks/meta";
import { PERSON_COLUMNS, fetchActivePeople, fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { createMilestone } from "./actions";

export const metadata: Metadata = { title: "Milestones" };

export default async function MilestonesPage() {
  const supabase = await createClient();
  const [, milestones, tasks, { options: units }, people] = await Promise.all([
    getMember(),
    supabase
      .from("milestones")
      .select(`*, unit:units(name), owner:people(${PERSON_COLUMNS})`)
      .order("due_date", { ascending: true, nullsFirst: false })
      .then(check),
    supabase.from("tasks").select("milestone_id, status").not("milestone_id", "is", null).then(check),
    fetchUnitOptions(supabase),
    fetchActivePeople(supabase),
  ]);

  const counts = new Map<string, { done: number; total: number }>();
  for (const t of tasks) {
    if (!t.milestone_id || t.status === "cancelled") continue;
    const c = counts.get(t.milestone_id) ?? { done: 0, total: 0 };
    c.total++;
    if (t.status === "done") c.done++;
    counts.set(t.milestone_id, c);
  }
  const current = milestones.filter((m) => m.status === "planned" || m.status === "active");
  const past = milestones.filter((m) => m.status === "done" || m.status === "cancelled");

  const renderList = (list: typeof milestones) => (
    <ul className="divide-y rounded-lg border">
      {list.map((m) => {
        const c = counts.get(m.id);
        return (
          <li key={m.id}>
            <Link href={`/milestones/${m.id}`} className="block space-y-2 px-3 py-3 hover:bg-muted/50">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="font-medium break-words">{m.title}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {m.due_date ? `Due ${formatDate(m.due_date)}` : "No due date"}
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                <span className={cn(m.status === "active" && "font-medium text-primary")}>
                  {MILESTONE_STATUS_LABEL[m.status]}
                </span>
                {" · "}
                {m.unit?.name ?? "Whole team"}
                {m.owner ? ` · ${personName(m.owner)}` : null}
                {c ? ` · ${c.done}/${c.total} tasks done` : " · no tasks"}
              </p>
              {c?.total ? <ProgressBar value={Math.round((c.done / c.total) * 100)} label={`${m.title} progress`} /> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <Link href="/tasks" className="text-sm text-muted-foreground hover:text-foreground">
          ← Tasks
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Milestones</h1>
      </div>

      <section aria-labelledby="current-h" className="space-y-3">
        <h2 id="current-h" className="text-lg font-semibold">
          Planned and active
        </h2>
        {current.length ? renderList(current) : <p className="text-sm text-muted-foreground">No milestones yet.</p>}
      </section>

      <details className="rounded-lg border">
        <summary className="cursor-pointer px-4 py-3 font-medium select-none">New Milestone</summary>
        <ActionForm action={createMilestone} className="space-y-4 border-t p-4">
          <MilestoneFields
            units={units}
            people={people.map((p) => ({ id: p.id, label: personName(p) }))}
            idPrefix="new"
            isNew
          />
          <SubmitButton size="lg" pendingText="Creating…">
            Create Milestone
          </SubmitButton>
        </ActionForm>
      </details>

      {past.length ? (
        <section aria-labelledby="past-h" className="space-y-3">
          <h2 id="past-h" className="text-lg font-semibold">
            Done and cancelled
          </h2>
          {renderList(past)}
        </section>
      ) : null}
    </div>
  );
}
