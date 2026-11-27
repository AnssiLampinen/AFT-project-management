import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { NativeSelect } from "@/components/native-select";
import { TaskList } from "@/components/tasks/task-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getMember } from "@/lib/auth/session";
import { Constants } from "@/lib/database.types";
import { todayIso } from "@/lib/dates";
import { personName } from "@/lib/people";
import { STATUS_LABEL, parseTaskFilter, taskFilterQuery } from "@/lib/tasks/meta";
import { fetchActivePeople, fetchMilestoneOptions, fetchTasks, fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Tasks" };

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const filter = parseTaskFilter(await searchParams);
  const supabase = await createClient();
  const [member, { units, options: unitOptions }, milestones, people] = await Promise.all([
    getMember(),
    fetchUnitOptions(supabase),
    fetchMilestoneOptions(supabase),
    fetchActivePeople(supabase),
  ]);
  const tasks = await fetchTasks(supabase, filter, member.person.id, units);

  const filtered = taskFilterQuery({ ...filter, view: "list" }) !== "";
  const quick = [
    { label: "Everyone", href: `/tasks${taskFilterQuery(filter, { mine: false, assignee: null })}`, active: !filter.mine },
    { label: "Mine", href: `/tasks${taskFilterQuery(filter, { mine: true, assignee: null })}`, active: filter.mine },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="lg">
            <Link href="/milestones">Milestones</Link>
          </Button>
          <Button asChild size="lg">
            <Link href="/tasks/new">
              <Plus aria-hidden="true" />
              New Task
            </Link>
          </Button>
        </div>
      </div>

      <nav aria-label="Task scope" className="flex gap-1 rounded-lg bg-muted p-1 sm:w-fit">
        {quick.map((q) => (
          <Link
            key={q.label}
            href={q.href}
            aria-current={q.active ? "page" : undefined}
            className={cn(
              "flex-1 rounded-md px-4 py-1.5 text-center text-sm font-medium text-muted-foreground sm:flex-none",
              q.active && "bg-background text-foreground shadow-xs",
            )}
          >
            {q.label}
          </Link>
        ))}
      </nav>

      <details className="group rounded-lg border sm:open:pb-0" open={filtered || undefined}>
        <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium select-none [&::-webkit-details-marker]:hidden">
          Filters{filtered ? " (active)" : ""}
          <span aria-hidden="true" className="ml-1 inline-block transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <form role="search" className="grid gap-3 border-t p-3 sm:grid-cols-2 lg:grid-cols-3">
          {filter.mine ? <input type="hidden" name="mine" value="1" /> : null}
          <div className="space-y-1.5">
            <Label htmlFor="q">Search</Label>
            <Input id="q" name="q" type="search" defaultValue={filter.q} placeholder="Task title…" autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <NativeSelect id="status" name="status" defaultValue={filter.status}>
              <option value="open">Open (not done)</option>
              <option value="all">All</option>
              {Constants.public.Enums.task_status.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="unit">Team</Label>
            <NativeSelect id="unit" name="unit" defaultValue={filter.unit ?? ""}>
              <option value="">All teams</option>
              {unitOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="milestone">Milestone</Label>
            <NativeSelect id="milestone" name="milestone" defaultValue={filter.milestone ?? ""}>
              <option value="">All milestones</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </NativeSelect>
          </div>
          {!filter.mine ? (
            <div className="space-y-1.5">
              <Label htmlFor="assignee">Assignee</Label>
              <NativeSelect id="assignee" name="assignee" defaultValue={filter.assignee ?? ""}>
                <option value="">Anyone</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {personName(p)}
                  </option>
                ))}
              </NativeSelect>
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            <Button type="submit" size="lg">
              Apply
            </Button>
            {filtered ? (
              <Button asChild variant="ghost" size="lg">
                <Link href={filter.mine ? "/tasks?mine=1" : "/tasks"}>Clear</Link>
              </Button>
            ) : null}
          </div>
        </form>
      </details>

      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
      </p>
      <TaskList
        tasks={tasks}
        today={todayIso()}
        empty={filter.mine ? "Nothing assigned to you. Nice." : "No tasks match. Try other filters."}
      />
    </div>
  );
}
