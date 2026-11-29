import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, ExternalLink, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NativeSelect } from "@/components/native-select";
import { TemplateFields } from "@/components/onboarding/template-fields";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { requirePermission } from "@/lib/auth/session";
import { scopeLabel } from "@/lib/onboarding/meta";
import { fetchPositionOptions } from "@/lib/onboarding/queries";
import { check } from "@/lib/org/queries";
import { personName } from "@/lib/people";
import { uuid } from "@/lib/schemas";
import { fetchActivePeople, fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import {
  addStep,
  assignFromTemplate,
  deleteStep,
  deleteTemplate,
  moveStep,
  updateStep,
  updateTemplate,
} from "../../actions";

export const metadata: Metadata = { title: "Onboarding Template" };

function StepFields({
  idPrefix,
  values = {},
}: {
  idPrefix: string;
  values?: { title?: string; description?: string | null; link_url?: string | null };
}) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-title`}>Step</Label>
        <Input
          id={`${idPrefix}-title`}
          name="title"
          required
          maxLength={300}
          defaultValue={values.title}
          placeholder="e.g. Complete the workshop safety training…"
          autoComplete="off"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-description`}>Details (optional)</Label>
        <Textarea id={`${idPrefix}-description`} name="description" rows={2} maxLength={5000} defaultValue={values.description ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-link`}>Link (optional)</Label>
        <Input
          autoComplete="off"
          id={`${idPrefix}-link`}
          name="link_url"
          type="url"
          defaultValue={values.link_url ?? ""}
          placeholder="https://drive.google.com/…"
          spellCheck={false}
        />
      </div>
    </>
  );
}

export default async function TemplatePage({ params }: PageProps<"/onboarding/templates/[id]">) {
  await requirePermission("manage_onboarding");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [template, steps, assigned, people, { options: units }, positions] = await Promise.all([
    supabase
      .from("onboarding_templates")
      .select(
        `id, title, description, unit_id, position_id,
         unit:units!onboarding_templates_unit_id_fkey(id, name),
         position:positions!onboarding_templates_position_id_fkey(id, title)`,
      )
      .eq("id", id)
      .maybeSingle()
      .then(check),
    supabase
      .from("onboarding_template_items")
      .select("id, title, description, link_url, sort_order")
      .eq("template_id", id)
      .order("sort_order")
      .order("created_at")
      .then(check),
    supabase
      .from("onboarding_checklists")
      .select("id, completed_at, person:people!onboarding_checklists_person_id_fkey(id, full_name, display_name)")
      .eq("template_id", id)
      .then(check),
    fetchActivePeople(supabase),
    fetchUnitOptions(supabase),
    fetchPositionOptions(supabase),
  ]);
  if (!template) notFound();
  const assignedIds = new Set(assigned.flatMap((a) => (a.person ? [a.person.id] : [])));

  return (
    <div className="max-w-3xl space-y-8">
      <div className="space-y-1">
        <Link
          href="/onboarding/templates"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Templates
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight break-words">{template.title}</h1>
        <p className="text-sm text-muted-foreground">For {scopeLabel(template)}</p>
        {template.description ? <p className="whitespace-pre-wrap">{template.description}</p> : null}
      </div>

      <section aria-labelledby="steps-h" className="space-y-3">
        <h2 id="steps-h" className="text-lg font-semibold">
          Steps <span className="text-sm font-normal text-muted-foreground tabular-nums">({steps.length})</span>
        </h2>
        {steps.length ? (
          <ol className="divide-y rounded-lg border">
            {steps.map((s, i) => (
              <li key={s.id} className="space-y-2 px-3 py-3">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 w-6 shrink-0 text-sm text-muted-foreground tabular-nums">{i + 1}.</span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-sm font-medium break-words">{s.title}</p>
                    {s.description ? (
                      <p className="text-sm whitespace-pre-wrap break-words text-muted-foreground">{s.description}</p>
                    ) : null}
                    {s.link_url ? (
                      <a
                        href={s.link_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
                      >
                        <ExternalLink aria-hidden="true" className="size-3.5" />
                        Open link
                      </a>
                    ) : null}
                  </div>
                  <div className="flex shrink-0">
                    <ActionForm action={moveStep.bind(null, template.id, s.id, "up")}>
                      <SubmitButton variant="ghost" size="icon-sm" disabled={i === 0} aria-label={`Move “${s.title}” up`} pendingText="…">
                        <ArrowUp aria-hidden="true" />
                      </SubmitButton>
                    </ActionForm>
                    <ActionForm action={moveStep.bind(null, template.id, s.id, "down")}>
                      <SubmitButton
                        variant="ghost"
                        size="icon-sm"
                        disabled={i === steps.length - 1}
                        aria-label={`Move “${s.title}” down`}
                        pendingText="…"
                      >
                        <ArrowDown aria-hidden="true" />
                      </SubmitButton>
                    </ActionForm>
                    <ActionForm action={deleteStep.bind(null, template.id, s.id)} confirm={`Remove the step “${s.title}”?`}>
                      <SubmitButton variant="ghost" size="icon-sm" aria-label={`Remove “${s.title}”`} pendingText="…">
                        <X aria-hidden="true" />
                      </SubmitButton>
                    </ActionForm>
                  </div>
                </div>
                <details className="ml-8">
                  <summary className="cursor-pointer text-xs text-muted-foreground select-none">Edit Step</summary>
                  <ActionForm action={updateStep.bind(null, template.id, s.id)} className="mt-2 space-y-3">
                    <StepFields idPrefix={`step-${s.id}`} values={s} />
                    <SubmitButton variant="outline" size="sm">
                      Save Step
                    </SubmitButton>
                  </ActionForm>
                </details>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">No steps yet.</p>
        )}
        <Card>
          <CardHeader>
            <CardTitle>Add Step</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm action={addStep.bind(null, template.id)} className="space-y-3" resetOnSuccess>
              <StepFields idPrefix="new-step" />
              <SubmitButton pendingText="Adding…">Add Step</SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground">
          Changes apply to checklists assigned from now on. People who already have this checklist keep their copy.
        </p>
      </section>

      <section aria-labelledby="assigned-h" className="space-y-3">
        <h2 id="assigned-h" className="text-lg font-semibold">
          Assigned To <span className="text-sm font-normal text-muted-foreground tabular-nums">({assigned.length})</span>
        </h2>
        {assigned.length ? (
          <ul className="flex flex-wrap gap-2 text-sm">
            {assigned.map((a) =>
              a.person ? (
                <li key={a.id}>
                  <Link
                    href={`/people/${a.person.id}#onboarding-h`}
                    className="inline-flex items-center gap-1 rounded-full border px-3 py-1 hover:bg-muted"
                  >
                    {personName(a.person)}
                    <span className="text-xs text-muted-foreground">{a.completed_at ? "· done" : ""}</span>
                  </Link>
                </li>
              ) : null,
            )}
          </ul>
        ) : null}
        <ActionForm action={assignFromTemplate.bind(null, template.id)} className="flex flex-wrap items-end gap-2" resetOnSuccess>
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="person_id">Assign to</Label>
            <NativeSelect id="person_id" name="person_id" required defaultValue="">
              <option value="" disabled>
                Pick a member…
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
          <SubmitButton variant="outline">Assign</SubmitButton>
        </ActionForm>
      </section>

      <details className="rounded-lg border">
        <summary className="cursor-pointer px-4 py-3 font-medium select-none">Edit Template</summary>
        <div className="space-y-6 border-t p-4">
          <ActionForm action={updateTemplate.bind(null, template.id)} className="space-y-4">
            <TemplateFields values={template} units={units} positions={positions} />
            <SubmitButton size="lg">Save Template</SubmitButton>
          </ActionForm>
          <ActionForm
            action={deleteTemplate.bind(null, template.id)}
            confirm={`Delete “${template.title}”? People who already have it keep their checklist.`}
          >
            <SubmitButton variant="destructive" pendingText="Deleting…">
              Delete Template
            </SubmitButton>
          </ActionForm>
        </div>
      </details>
    </div>
  );
}
