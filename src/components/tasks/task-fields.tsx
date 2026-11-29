import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Constants } from "@/lib/database.types";
import { PRIORITY_LABEL, STATUS_LABEL, type TaskPriority, type TaskStatus } from "@/lib/tasks/meta";
import { DateInput } from "@/components/date-input";

export type Option = { id: string; label: string };

export type TaskValues = {
  title: string;
  description: string | null;
  unit_id: string | null;
  milestone_id: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  start_date: string | null;
  due_date: string | null;
  progress: number | null;
  estimated_hours?: number | null;
};

/** Inputs shared by the new-task and edit-task forms. */
export function TaskFields({
  values,
  units,
  milestones,
}: {
  values?: Partial<TaskValues>;
  units: Option[];
  milestones: Option[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" required maxLength={300} defaultValue={values?.title} autoComplete="off" />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="description">Description (optional)</Label>
        <Textarea
          id="description"
          name="description"
          rows={5}
          maxLength={20000}
          defaultValue={values?.description ?? ""}
          placeholder="What needs doing, links to specs, acceptance criteria…"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="status">Status</Label>
        <NativeSelect id="status" name="status" defaultValue={values?.status ?? "todo"}>
          {Constants.public.Enums.task_status.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="priority">Priority</Label>
        <NativeSelect id="priority" name="priority" defaultValue={values?.priority ?? "normal"}>
          {Constants.public.Enums.task_priority.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABEL[p]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="unit_id">Team</Label>
        <NativeSelect id="unit_id" name="unit_id" defaultValue={values?.unit_id ?? ""}>
          <option value="">No team</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="milestone_id">Milestone</Label>
        <NativeSelect id="milestone_id" name="milestone_id" defaultValue={values?.milestone_id ?? ""}>
          <option value="">No milestone</option>
          {milestones.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="start_date">Start date (optional)</Label>
        <DateInput id="start_date" name="start_date" defaultValue={values?.start_date ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="due_date">Due date (optional)</Label>
        <DateInput id="due_date" name="due_date" defaultValue={values?.due_date ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="progress">Progress % (optional)</Label>
        <Input
          autoComplete="off"
          id="progress"
          name="progress"
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          step={5}
          defaultValue={values?.progress ?? ""}
          placeholder="From subtasks"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="estimated_hours">Estimated hours (optional)</Label>
        <Input
          id="estimated_hours"
          name="estimated_hours"
          inputMode="decimal"
          defaultValue={values?.estimated_hours ?? ""}
          placeholder="e.g. 20…"
          autoComplete="off"
        />
      </div>
    </div>
  );
}
