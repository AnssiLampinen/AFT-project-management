import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PartFields } from "@/components/parts/part-fields";
import { getMember } from "@/lib/auth/session";
import { check } from "@/lib/org/queries";
import { uuid } from "@/lib/schemas";
import { fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { createPart } from "../actions";

export const metadata: Metadata = { title: "Make a Request" };

const idParam = (v: string | string[] | undefined) =>
  typeof v === "string" && uuid.safeParse(v).success ? v : null;

/** Opened from /parts, or from a task (?task=) so the request is linked to it. */
export default async function NewPartPage({ searchParams }: PageProps<"/parts/new">) {
  const params = await searchParams;
  const taskId = idParam(params.task);
  const unitId = idParam(params.unit);

  const supabase = await createClient();
  const [, { options: units }, task] = await Promise.all([
    getMember(),
    fetchUnitOptions(supabase),
    taskId ? supabase.from("tasks").select("id, title, unit_id").eq("id", taskId).maybeSingle().then(check) : null,
  ]);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-1">
        {task ? (
          <p className="text-sm text-muted-foreground">
            For task{" "}
            <Link href={`/tasks/${task.id}`} className="underline-offset-4 hover:underline">
              {task.title}
            </Link>
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight">Make a Request</h1>
        <p className="text-sm text-muted-foreground">
          The request goes to your team&apos;s partnerships contact, who finds a partner or a supplier for it.
        </p>
      </div>
      <ActionForm action={createPart} className="space-y-4">
        {task ? <input type="hidden" name="task_id" value={task.id} /> : null}
        <PartFields units={units} values={{ unit_id: task?.unit_id ?? unitId }} />
        <SubmitButton size="lg" pendingText="Sending…">
          Send Request
        </SubmitButton>
      </ActionForm>
    </div>
  );
}
