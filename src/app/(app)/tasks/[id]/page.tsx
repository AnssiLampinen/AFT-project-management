import { cn } from "@/lib/utils";
import { TaskBudgetSection } from "@/components/tasks/task-budget";
import { fetchTaskBudget } from "@/lib/tasks/budget";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Plus, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NativeSelect } from "@/components/native-select";
import { Arrival, NeededBy, PartStatusPill } from "@/components/parts/part-bits";
import { PersonAvatar } from "@/components/person-avatar";
import { DueDate, PriorityText, ProgressBar, StatusPill } from "@/components/tasks/task-bits";
import { TaskFields } from "@/components/tasks/task-fields";
import { TaskList } from "@/components/tasks/task-list";
import { TaskTimeline } from "@/components/tasks/task-timeline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { can, getMember } from "@/lib/auth/session";
import { Constants } from "@/lib/database.types";
import { formatDate, todayIso } from "@/lib/dates";
import { check } from "@/lib/org/queries";
import { CLOSED_PART_STATUSES, formatQuantity, isPartClosed } from "@/lib/parts/meta";
import { personName } from "@/lib/people";
import { uuid } from "@/lib/schemas";
import { STATUS_LABEL, isClosed, taskProgress } from "@/lib/tasks/meta";
import {
  PERSON_COLUMNS,
  TASK_LIST_SELECT,
  canEditTask,
  fetchActivePeople,
  fetchDependencyChain,
  fetchMilestoneOptions,
  fetchUnitOptions,
  normalizeTask,
  withSubtasks,
} from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { describeActivity, linkLabel } from "@/lib/tasks/format";
import { spanWindow } from "@/lib/tasks/views";
import {
  addAssignee,
  addComment,
  addDependency,
  addLink,
  deleteComment,
  deleteTask,
  removeAssignee,
  removeDependency,
  removeLink,
  setTaskStatus,
  updateTask,
} from "../actions";
import { linkPart, unlinkTaskPart } from "../../parts/actions";

export const metadata: Metadata = { title: "Task" };

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Helsinki",
});

export default async function TaskPage({ params }: PageProps<"/tasks/[id]">) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [member, task, subtasks, deps, blocking, links, comments, activity, parts, chain, budget] = await Promise.all([
    getMember(),
    supabase
      .from("tasks")
      .select(
        `*, unit:units(id, name, color), milestone:milestones(id, title),
         parent:tasks!parent_task_id(id, title),
         creator:people!tasks_created_by_fkey(${PERSON_COLUMNS}),
         assignees:task_assignees(person:people(${PERSON_COLUMNS}))`,
      )
      .eq("id", id)
      .maybeSingle()
      .then(check)
      .then((row) => (row ? normalizeTask(row) : null)),
    supabase
      .from("tasks")
      .select(TASK_LIST_SELECT)
      .eq("parent_task_id", id)
      .order("created_at")
      .then(check)
      .then((rows) => withSubtasks(supabase, rows)),
    supabase
      .from("task_dependencies")
      .select("id, task:tasks!task_dependencies_depends_on_task_id_fkey(id, title, status)")
      .eq("task_id", id)
      .then(check),
    supabase
      .from("task_dependencies")
      .select("id, task:tasks!task_dependencies_task_id_fkey(id, title, status)")
      .eq("depends_on_task_id", id)
      .then(check),
    supabase.from("task_links").select("id, url, title").eq("task_id", id).order("created_at").then(check),
    supabase
      .from("task_comments")
      .select(`id, body, created_at, edited_at, author:people(${PERSON_COLUMNS})`)
      .eq("task_id", id)
      .order("created_at")
      .then(check),
    supabase
      .from("task_activity")
      .select(`id, kind, data, created_at, actor:people(${PERSON_COLUMNS})`)
      .eq("task_id", id)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(check),
    supabase
      .from("task_parts")
      .select("id, part:part_requests(id, name, status, quantity, needed_by, expected_on)")
      .eq("task_id", id)
      .order("created_at")
      .then(check),
    fetchDependencyChain(supabase, id),
    fetchTaskBudget(supabase, id),
  ]);
  if (!task) notFound();

  const me = member.person.id;
  const editable = canEditTask(task, me, can(member, "manage_tasks"));
  const deletable = can(member, "manage_tasks") || task.created_by === me;
  const today = todayIso();
  const assignees = task.assignees.flatMap((a) => (a.person ? [a.person] : []));
  const progress = taskProgress(task.progress, subtasks);
  // Mini timeline: every task connected through dependencies, any number of steps away.
  const chainWindow = chain.tasks.length > 1 ? spanWindow(chain.tasks.flatMap((t) => [t.start_date, t.due_date])) : null;
  const undated = chain.tasks.filter((t) => !t.start_date && !t.due_date).length;

  // Only needed for editing forms.
  const [people, unitData, milestones, otherTasks, openParts] = editable
    ? await Promise.all([
        fetchActivePeople(supabase),
        fetchUnitOptions(supabase),
        fetchMilestoneOptions(supabase),
        supabase
          .from("tasks")
          .select("id, title")
          .neq("id", id)
          .not("status", "in", "(done,cancelled)")
          .order("title")
          .limit(500)
          .then(check),
        supabase
          .from("part_requests")
          .select("id, name")
          .not("status", "in", `(${CLOSED_PART_STATUSES.join(",")})`)
          .order("name")
          .limit(500)
          .then(check),
      ])
    : [[], { options: [] }, [], [], []];

  const peopleById = new Map(
    [...people, ...assignees].map((p) => [p.id, personName(p)] as const),
  );
  const assignedIds = new Set(assignees.map((p) => p.id));
  const depIds = new Set(deps.flatMap((d) => (d.task ? [d.task.id] : [])));
  const openDeps = deps.filter((d) => d.task && !isClosed(d.task.status));
  const linkedPartIds = new Set(parts.flatMap((p) => (p.part ? [p.part.id] : [])));
  const pendingParts = parts.filter((p) => p.part && !isPartClosed(p.part.status)).length;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link
          href={task.parent ? `/tasks/${task.parent.id}` : "/tasks"}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {task.parent ? task.parent.title : "Tasks"}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight break-words">{task.title}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          {/* Editors see the status in the one-click status bar below. */}
          {editable ? null : <StatusPill status={task.status} />}
          <PriorityText priority={task.priority} />
          <DueDate due={task.due_date} status={task.status} today={today} className="text-sm" />
          {task.unit ? (
            <Link href={`/tasks?mine=0&unit=${task.unit.id}`} className="text-muted-foreground hover:underline">
              {task.unit.name}
            </Link>
          ) : null}
          {task.milestone ? (
            <Link href={`/milestones/${task.milestone.id}`} className="text-muted-foreground hover:underline">
              ◆ {task.milestone.title}
            </Link>
          ) : null}
        </div>
        {openDeps.length ? (
          <p className="text-sm text-amber-700 dark:text-amber-300">
            Waiting on {openDeps.length} unfinished {openDeps.length === 1 ? "task" : "tasks"}.
          </p>
        ) : null}
        {pendingParts ? (
          <p className="text-sm text-amber-700 dark:text-amber-300">
            Waiting on {pendingParts} {pendingParts === 1 ? "part" : "parts"}.
          </p>
        ) : null}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-8">
          {editable ? (
            // One click sets the status.
            <div role="group" aria-label="Set status" className="flex flex-wrap gap-1 rounded-lg bg-muted p-1 sm:w-fit">
              {Constants.public.Enums.task_status.map((s) => (
                <ActionForm key={s} action={setTaskStatus.bind(null, task.id)} className="flex-1 sm:flex-none">
                  <input type="hidden" name="status" value={s} />
                  <button
                    type="submit"
                    disabled={s === task.status}
                    aria-pressed={s === task.status}
                    className={cn(
                      "w-full rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                      s === task.status && "bg-background text-foreground shadow-xs",
                    )}
                  >
                    {STATUS_LABEL[s]}
                  </button>
                </ActionForm>
              ))}
            </div>
          ) : null}

          {task.description ? (
            <section aria-labelledby="desc-h" className="space-y-2">
              <h2 id="desc-h" className="sr-only">
                Description
              </h2>
              <p className="whitespace-pre-wrap break-words">{task.description}</p>
            </section>
          ) : null}

          <section aria-labelledby="sub-h" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="sub-h" className="text-lg font-semibold">
                Subtasks
              </h2>
              <Button asChild variant="outline" size="sm">
                <Link href={`/tasks/new?parent=${task.id}`}>
                  <Plus aria-hidden="true" />
                  Add Subtask
                </Link>
              </Button>
            </div>
            <TaskList tasks={subtasks} today={today} showParent={false} empty="No subtasks." />
          </section>

          <section aria-labelledby="dep-h" className="space-y-3">
            <h2 id="dep-h" className="text-lg font-semibold">
              Dependencies
            </h2>
            {deps.length || blocking.length ? (
              <ul className="space-y-2 text-sm">
                {deps.map((d) =>
                  d.task ? (
                    <li key={d.id} className="flex items-center gap-2">
                      <span className="text-muted-foreground">Waiting on</span>
                      <Link href={`/tasks/${d.task.id}`} className="min-w-0 truncate font-medium hover:underline">
                        {d.task.title}
                      </Link>
                      <StatusPill status={d.task.status} />
                      {editable ? (
                        <ActionForm action={removeDependency.bind(null, task.id, d.id)} className="ml-auto">
                          <SubmitButton variant="ghost" size="icon-sm" aria-label={`Remove dependency on ${d.task.title}`} pendingText="…">
                            <X aria-hidden="true" />
                          </SubmitButton>
                        </ActionForm>
                      ) : null}
                    </li>
                  ) : null,
                )}
                {blocking.map((d) =>
                  d.task ? (
                    <li key={d.id} className="flex items-center gap-2">
                      <span className="text-muted-foreground">Blocks</span>
                      <Link href={`/tasks/${d.task.id}`} className="min-w-0 truncate font-medium hover:underline">
                        {d.task.title}
                      </Link>
                      <StatusPill status={d.task.status} />
                    </li>
                  ) : null,
                )}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">None.</p>
            )}
            {chainWindow ? (
              <div className="space-y-2">
                <h3 className="text-sm font-medium">
                  Connected tasks{" "}
                  <span className="font-normal text-muted-foreground tabular-nums">({chain.tasks.length - 1})</span>
                </h3>
                <TaskTimeline
                  tasks={chain.tasks}
                  dependencies={chain.edges}
                  milestones={[]}
                  win={chainWindow}
                  today={today}
                  focusId={task.id}
                />
                {undated ? (
                  <p className="text-xs text-muted-foreground">
                    {undated} connected {undated === 1 ? "task has" : "tasks have"} no dates and {undated === 1 ? "isn't" : "aren't"}{" "}
                    shown.
                  </p>
                ) : null}
              </div>
            ) : null}
            {editable ? (
              <ActionForm action={addDependency.bind(null, task.id)} className="flex flex-wrap items-end gap-2" resetOnSuccess>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Label htmlFor="depends_on_task_id">This task waits on</Label>
                  <NativeSelect id="depends_on_task_id" name="depends_on_task_id" required defaultValue="">
                    <option value="" disabled>
                      Pick a task…
                    </option>
                    {otherTasks
                      .filter((t) => !depIds.has(t.id))
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </NativeSelect>
                </div>
                <SubmitButton variant="outline">Add</SubmitButton>
              </ActionForm>
            ) : null}
          </section>

          <section aria-labelledby="parts-h" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="parts-h" className="text-lg font-semibold">
                Parts
              </h2>
              <Button asChild variant="outline" size="sm">
                <Link href={`/parts/new?task=${task.id}`}>
                  <Plus aria-hidden="true" />
                  Request a Part
                </Link>
              </Button>
            </div>
            {parts.length ? (
              <ul className="space-y-2 text-sm">
                {parts.map((p) =>
                  p.part ? (
                    <li key={p.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link href={`/parts/${p.part.id}`} className="min-w-0 truncate font-medium hover:underline">
                        {p.part.name}
                      </Link>
                      {p.part.quantity !== 1 ? (
                        <span className="text-muted-foreground tabular-nums">× {formatQuantity(p.part.quantity)}</span>
                      ) : null}
                      <PartStatusPill status={p.part.status} />
                      <NeededBy date={p.part.needed_by} status={p.part.status} today={today} />
                      <Arrival expected={p.part.expected_on} needed={p.part.needed_by} status={p.part.status} today={today} />
                      {editable ? (
                        <ActionForm action={unlinkTaskPart.bind(null, p.id)} className="ml-auto">
                          <SubmitButton variant="ghost" size="icon-sm" aria-label={`Unlink ${p.part.name}`} pendingText="…">
                            <X aria-hidden="true" />
                          </SubmitButton>
                        </ActionForm>
                      ) : null}
                    </li>
                  ) : null,
                )}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No parts needed.</p>
            )}
            {editable && openParts.some((p) => !linkedPartIds.has(p.id)) ? (
              <ActionForm action={linkPart.bind(null, task.id)} className="flex flex-wrap items-end gap-2" resetOnSuccess>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Label htmlFor="part_request_id">Link an existing request</Label>
                  <NativeSelect id="part_request_id" name="part_request_id" required defaultValue="">
                    <option value="" disabled>
                      Pick a part request…
                    </option>
                    {openParts
                      .filter((p) => !linkedPartIds.has(p.id))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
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
                      <ActionForm action={removeLink.bind(null, task.id, l.id)} className="ml-auto">
                        <SubmitButton variant="ghost" size="icon-sm" aria-label={`Remove link ${linkLabel(l)}`} pendingText="…">
                          <X aria-hidden="true" />
                        </SubmitButton>
                      </ActionForm>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No links. Add Drive files, CAD or specs here.</p>
            )}
            {editable ? (
              <ActionForm action={addLink.bind(null, task.id)} className="grid gap-2 sm:grid-cols-[2fr_1fr_auto] sm:items-end" resetOnSuccess>
                <div className="space-y-1.5">
                  <Label htmlFor="link-url">Link</Label>
                  <Input id="link-url" name="url" type="url" required placeholder="https://drive.google.com/…" spellCheck={false} autoComplete="off" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="link-title">Name (optional)</Label>
                  <Input id="link-title" name="title" maxLength={300} autoComplete="off" />
                </div>
                <SubmitButton variant="outline">Add Link</SubmitButton>
              </ActionForm>
            ) : null}
          </section>

          <TaskBudgetSection
            taskId={task.id}
            budget={budget}
            editable={editable}
            managesTasks={can(member, "manage_tasks")}
            me={me}
            people={people}
            today={today}
          />

          <section aria-labelledby="comments-h" className="space-y-3">
            <h2 id="comments-h" className="text-lg font-semibold">
              Comments
            </h2>
            {comments.length ? (
              <ul className="space-y-4">
                {comments.map((c) => (
                  <li key={c.id} className="flex gap-3">
                    {c.author ? <PersonAvatar person={c.author} size="sm" className="mt-0.5" /> : null}
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                        <span className="font-medium">{c.author ? personName(c.author) : "Former member"}</span>
                        <time dateTime={c.created_at} className="text-xs text-muted-foreground tabular-nums">
                          {timeFmt.format(new Date(c.created_at))}
                          {c.edited_at ? " (edited)" : null}
                        </time>
                      </p>
                      <p className="text-sm whitespace-pre-wrap break-words">{c.body}</p>
                      {c.author?.id === me || can(member, "manage_tasks") ? (
                        <ActionForm action={deleteComment.bind(null, task.id, c.id)} confirm="Delete this comment?">
                          <SubmitButton variant="link" size="sm" className="h-auto px-0 text-xs text-muted-foreground" pendingText="Deleting…">
                            Delete
                          </SubmitButton>
                        </ActionForm>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            <ActionForm action={addComment.bind(null, task.id)} className="space-y-2" resetOnSuccess>
              <Label htmlFor="comment-body" className="sr-only">
                Comment
              </Label>
              <Textarea id="comment-body" name="body" rows={3} required maxLength={10000} placeholder="Write a comment…" />
              <SubmitButton pendingText="Posting…">Comment</SubmitButton>
            </ActionForm>
          </section>
        </div>

        <aside className="space-y-8">
          <section aria-labelledby="assignees-h" className="space-y-3">
            <h2 id="assignees-h" className="text-sm font-semibold text-muted-foreground">
              Assignees
            </h2>
            {assignees.length ? (
              <ul className="space-y-2">
                {assignees.map((p) => (
                  <li key={p.id} className="flex items-center gap-2">
                    <Link href={`/people/${p.id}`} className="flex min-w-0 flex-1 items-center gap-2 hover:underline">
                      <PersonAvatar person={p} size="sm" />
                      <span className="truncate text-sm">{personName(p)}</span>
                    </Link>
                    {editable ? (
                      <ActionForm action={removeAssignee.bind(null, task.id, p.id)}>
                        <SubmitButton variant="ghost" size="icon-sm" aria-label={`Unassign ${personName(p)}`} pendingText="…">
                          <X aria-hidden="true" />
                        </SubmitButton>
                      </ActionForm>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nobody yet.</p>
            )}
            {editable ? (
              <ActionForm action={addAssignee.bind(null, task.id)} className="flex items-end gap-2" resetOnSuccess>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Label htmlFor="person_id" className="sr-only">
                    Add assignee
                  </Label>
                  <NativeSelect id="person_id" name="person_id" required defaultValue="">
                    <option value="" disabled>
                      Add person…
                    </option>
                    {people
                      .filter((p) => !assignedIds.has(p.id))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {personName(p)}
                        </option>
                      ))}
                  </NativeSelect>
                </div>
                <SubmitButton variant="outline">Add</SubmitButton>
              </ActionForm>
            ) : null}
          </section>

          <section aria-labelledby="details-h" className="space-y-3 text-sm">
            <h2 id="details-h" className="font-semibold text-muted-foreground">
              Details
            </h2>
            {progress !== null ? <ProgressBar value={progress} /> : null}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
              <dt className="text-muted-foreground">Start</dt>
              <dd className="tabular-nums">{task.start_date ? formatDate(task.start_date) : "–"}</dd>
              <dt className="text-muted-foreground">Due</dt>
              <dd className="tabular-nums">{task.due_date ? formatDate(task.due_date) : "–"}</dd>
              <dt className="text-muted-foreground">Created by</dt>
              <dd className="min-w-0 truncate">{task.creator ? personName(task.creator) : "–"}</dd>
            </dl>
          </section>

          <section aria-labelledby="activity-h" className="space-y-3">
            <h2 id="activity-h" className="text-sm font-semibold text-muted-foreground">
              Activity
            </h2>
            <ol className="space-y-2 text-xs">
              {activity.map((a) => (
                <li key={a.id}>
                  <span className="font-medium">{a.actor ? personName(a.actor) : "System"}</span>{" "}
                  {describeActivity(a.kind, a.data, peopleById)}
                  <time dateTime={a.created_at} className="block text-muted-foreground tabular-nums">
                    {timeFmt.format(new Date(a.created_at))}
                  </time>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>

      {editable ? (
        <details className="rounded-lg border">
          <summary className="cursor-pointer px-4 py-3 font-medium select-none">Edit Task</summary>
          <div className="space-y-6 border-t p-4">
            <ActionForm action={updateTask.bind(null, task.id)} className="space-y-4">
              <TaskFields
                values={task}
                units={unitData.options}
                milestones={milestones.map((m) => ({ id: m.id, label: m.title }))}
              />
              <SubmitButton size="lg">Save Task</SubmitButton>
            </ActionForm>
            {deletable ? (
              <ActionForm
                action={deleteTask.bind(null, task.id)}
                confirm={`Delete "${task.title}" and all its subtasks? This cannot be undone.`}
              >
                <SubmitButton variant="destructive" pendingText="Deleting…">
                  Delete Task
                </SubmitButton>
              </ActionForm>
            ) : null}
          </div>
        </details>
      ) : null}
    </div>
  );
}
