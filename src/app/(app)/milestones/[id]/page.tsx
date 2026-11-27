import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { MilestoneFields } from "@/components/tasks/milestone-fields";
import { ProgressBar } from "@/components/tasks/task-bits";
import { TaskList } from "@/components/tasks/task-list";
import { Button } from "@/components/ui/button";
import { can, getMember } from "@/lib/auth/session";
import { formatDate, todayIso } from "@/lib/dates";
import { check } from "@/lib/org/queries";
import { personName } from "@/lib/people";
import { uuid } from "@/lib/schemas";
import { MILESTONE_STATUS_LABEL, parseTaskFilter } from "@/lib/tasks/meta";
import { PERSON_COLUMNS, fetchActivePeople, fetchTasks, fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { deleteMilestone, updateMilestone } from "../actions";

export const metadata: Metadata = { title: "Milestone" };

export default async function MilestonePage({ params }: PageProps<"/milestones/[id]">) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [member, milestone, unitData] = await Promise.all([
    getMember(),
    supabase
      .from("milestones")
      .select(`*, unit:units(id, name), owner:people(${PERSON_COLUMNS})`)
      .eq("id", id)
      .maybeSingle()
      .then(check),
    fetchUnitOptions(supabase),
  ]);
  if (!milestone) notFound();

  const editable = can(member, "manage_tasks") || milestone.owner_id === member.person.id;
  const [tasks, people] = await Promise.all([
    fetchTasks(supabase, { ...parseTaskFilter({}), status: "all", milestone: id }, member.person.id, unitData.units),
    editable ? fetchActivePeople(supabase) : [],
  ]);

  const counted = tasks.filter((t) => t.status !== "cancelled");
  const done = counted.filter((t) => t.status === "done").length;
  const topLevel = tasks.filter((t) => !t.parent || !tasks.some((o) => o.id === t.parent?.id));

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/milestones" className="text-sm text-muted-foreground hover:text-foreground">
          ← Milestones
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight break-words">{milestone.title}</h1>
        <p className="text-sm text-muted-foreground">
          {MILESTONE_STATUS_LABEL[milestone.status]} · {milestone.unit?.name ?? "Whole team"}
          {milestone.owner ? ` · Owner: ${personName(milestone.owner)}` : null}
          {milestone.start_date || milestone.due_date ? (
            <span className="tabular-nums">
              {" · "}
              {milestone.start_date ? formatDate(milestone.start_date) : "…"} –{" "}
              {milestone.due_date ? formatDate(milestone.due_date) : "…"}
            </span>
          ) : null}
        </p>
        {counted.length ? (
          <div className="max-w-md">
            <ProgressBar value={Math.round((done / counted.length) * 100)} label="Milestone progress" />
          </div>
        ) : null}
        {milestone.description ? <p className="whitespace-pre-wrap break-words">{milestone.description}</p> : null}
      </div>

      <section aria-labelledby="tasks-h" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="tasks-h" className="text-lg font-semibold">
            Tasks <span className="text-sm font-normal text-muted-foreground tabular-nums">{done}/{counted.length} done</span>
          </h2>
          <Button asChild variant="outline" size="sm">
            <Link href={`/tasks/new?milestone=${milestone.id}${milestone.unit ? `&unit=${milestone.unit.id}` : ""}`}>
              <Plus aria-hidden="true" />
              Add Task
            </Link>
          </Button>
        </div>
        <TaskList tasks={topLevel} today={todayIso()} empty="No tasks in this milestone yet." />
      </section>

      {editable ? (
        <details className="rounded-lg border">
          <summary className="cursor-pointer px-4 py-3 font-medium select-none">Edit Milestone</summary>
          <div className="space-y-6 border-t p-4">
            <ActionForm action={updateMilestone.bind(null, milestone.id)} className="space-y-4">
              <MilestoneFields
                values={milestone}
                units={unitData.options}
                people={people.map((p) => ({ id: p.id, label: personName(p) }))}
              />
              <SubmitButton size="lg">Save Milestone</SubmitButton>
            </ActionForm>
            <ActionForm
              action={deleteMilestone.bind(null, milestone.id)}
              confirm={`Delete "${milestone.title}"? Its tasks are kept but lose the milestone.`}
            >
              <SubmitButton variant="destructive" pendingText="Deleting…">
                Delete Milestone
              </SubmitButton>
            </ActionForm>
          </div>
        </details>
      ) : null}
    </div>
  );
}
