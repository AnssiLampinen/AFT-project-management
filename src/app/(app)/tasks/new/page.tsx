import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { TaskFields } from "@/components/tasks/task-fields";
import { Label } from "@/components/ui/label";
import { getMember } from "@/lib/auth/session";
import { check } from "@/lib/org/queries";
import { uuid } from "@/lib/schemas";
import { fetchMilestoneOptions, fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { createTask } from "../actions";

export const metadata: Metadata = { title: "New Task" };

const idParam = (v: string | string[] | undefined) =>
  typeof v === "string" && uuid.safeParse(v).success ? v : null;

export default async function NewTaskPage({ searchParams }: PageProps<"/tasks/new">) {
  const params = await searchParams;
  const parentId = idParam(params.parent);
  const milestoneId = idParam(params.milestone);
  const unitId = idParam(params.unit);

  const supabase = await createClient();
  const [, { options: units }, milestones, parent] = await Promise.all([
    getMember(),
    fetchUnitOptions(supabase),
    fetchMilestoneOptions(supabase),
    parentId
      ? supabase.from("tasks").select("id, title, unit_id, milestone_id").eq("id", parentId).maybeSingle().then(check)
      : null,
  ]);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        {parent ? (
          <p className="text-sm text-muted-foreground">
            Subtask of{" "}
            <Link href={`/tasks/${parent.id}`} className="underline-offset-4 hover:underline">
              {parent.title}
            </Link>
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight">{parent ? "New Subtask" : "New Task"}</h1>
      </div>
      <ActionForm action={createTask} className="space-y-4">
        {parent ? <input type="hidden" name="parent_task_id" value={parent.id} /> : null}
        <TaskFields
          units={units}
          milestones={milestones.map((m) => ({ id: m.id, label: m.title }))}
          values={{
            unit_id: parent?.unit_id ?? unitId,
            milestone_id: parent?.milestone_id ?? milestoneId,
          }}
        />
        <div className="flex items-center gap-2">
          <input id="assign_me" name="assign_me" type="checkbox" defaultChecked className="size-4 accent-primary" />
          <Label htmlFor="assign_me">Assign to me</Label>
        </div>
        <SubmitButton size="lg" pendingText="Creating…">
          Create Task
        </SubmitButton>
      </ActionForm>
    </div>
  );
}
