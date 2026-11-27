import { CalendarClock } from "lucide-react";
import { formatDate } from "@/lib/dates";
import {
  PRIORITY_LABEL,
  PRIORITY_TONE,
  STATUS_LABEL,
  STATUS_TONE,
  dueState,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/tasks/meta";
import { cn } from "@/lib/utils";

export function StatusPill({ status, className }: { status: TaskStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap",
        STATUS_TONE[status],
        className,
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PriorityText({ priority }: { priority: TaskPriority }) {
  if (priority === "normal") return null;
  return <span className={cn("text-xs", PRIORITY_TONE[priority])}>{PRIORITY_LABEL[priority]}</span>;
}

export function DueDate({
  due,
  status,
  today,
  className,
}: {
  due: string | null;
  status: TaskStatus;
  today: string;
  className?: string;
}) {
  if (!due) return null;
  const state = dueState(due, status, today);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs whitespace-nowrap tabular-nums text-muted-foreground",
        state === "overdue" && "font-medium text-destructive",
        (state === "today" || state === "soon") && "text-amber-700 dark:text-amber-300",
        className,
      )}
    >
      <CalendarClock aria-hidden="true" className="size-3.5" />
      {state === "overdue" ? "Overdue · " : state === "today" ? "Today · " : null}
      {formatDate(due)}
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  return (
    <div className="flex items-center gap-2">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-label={label ?? "Progress"}
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
      <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{value}%</span>
    </div>
  );
}
