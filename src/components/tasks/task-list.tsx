import Link from "next/link";
import { CornerDownRight, ListChecks } from "lucide-react";
import { PersonAvatar } from "@/components/person-avatar";
import { personName } from "@/lib/people";
import type { TaskListItem } from "@/lib/tasks/queries";
import { DueDate, PriorityText, StatusPill } from "./task-bits";

/** Compact task rows: title, status, due date, assignees. Works on phones. */
export function TaskList({
  tasks,
  today,
  showParent = true,
  empty = "No tasks.",
}: {
  tasks: TaskListItem[];
  today: string;
  showParent?: boolean;
  empty?: string;
}) {
  if (!tasks.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y rounded-lg border">
      {tasks.map((t) => {
        const people = t.assignees.flatMap((a) => (a.person ? [a.person] : []));
        const subDone = t.subtasks.filter((s) => s.status === "done").length;
        return (
          <li key={t.id} className="[contain-intrinsic-size:auto_4.5rem] [content-visibility:auto]">
            <Link href={`/tasks/${t.id}`} className="flex gap-3 px-3 py-3 hover:bg-muted/50">
              <div className="min-w-0 flex-1 space-y-1">
                {showParent && t.parent ? (
                  <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                    <CornerDownRight aria-hidden="true" className="size-3 shrink-0" />
                    <span className="truncate">{t.parent.title}</span>
                  </p>
                ) : null}
                <p className="font-medium break-words">{t.title}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <StatusPill status={t.status} />
                  <PriorityText priority={t.priority} />
                  <DueDate due={t.due_date} status={t.status} today={today} />
                  {t.subtasks.length ? (
                    <span className="inline-flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
                      <ListChecks aria-hidden="true" className="size-3.5" />
                      {subDone}/{t.subtasks.length}
                    </span>
                  ) : null}
                  {t.unit ? (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full bg-muted-foreground"
                        style={t.unit.color ? { backgroundColor: t.unit.color } : undefined}
                      />
                      {t.unit.name}
                    </span>
                  ) : null}
                  {t.milestone ? (
                    <span className="truncate text-xs text-muted-foreground">◆ {t.milestone.title}</span>
                  ) : null}
                </div>
              </div>
              {people.length ? (
                <div className="flex shrink-0 -space-x-2 self-center" aria-label={people.map(personName).join(", ")}>
                  {people.slice(0, 3).map((p) => (
                    <PersonAvatar key={p.id} person={p} size="sm" className="ring-2 ring-background" />
                  ))}
                  {people.length > 3 ? (
                    <span className="flex size-6 items-center justify-center rounded-full bg-muted text-[0.65rem] tabular-nums ring-2 ring-background">
                      +{people.length - 3}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
