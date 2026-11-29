import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { TemplateFields } from "@/components/onboarding/template-fields";
import { PersonAvatar } from "@/components/person-avatar";
import { ProgressBar } from "@/components/tasks/task-bits";
import { requirePermission } from "@/lib/auth/session";
import { checklistProgress, scopeLabel } from "@/lib/onboarding/meta";
import { fetchPositionOptions, fetchTemplates } from "@/lib/onboarding/queries";
import { check } from "@/lib/org/queries";
import { personName } from "@/lib/people";
import { fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { createTemplate } from "@/app/(app)/onboarding/actions";

export const metadata: Metadata = { title: "Admin · Onboarding" };

/** Onboarding managers: who is still onboarding, and the templates checklists are made from. */
export default async function AdminOnboardingPage() {
  await requirePermission("manage_onboarding");
  const supabase = await createClient();
  const [inProgress, templates, { options: units }, positions] = await Promise.all([
    // Managers can read every checklist (RLS); show the ones still in progress.
    supabase
      .from("onboarding_checklists")
      .select(
        `id, title, person:people!onboarding_checklists_person_id_fkey(id, full_name, display_name, avatar_url),
         items:onboarding_checklist_items(done_at)`,
      )
      .is("completed_at", null)
      .order("created_at", { ascending: false })
      .limit(200)
      .then(check),
    fetchTemplates(supabase),
    fetchUnitOptions(supabase),
    fetchPositionOptions(supabase),
  ]);

  return (
    <div className="max-w-3xl space-y-8">
      <section aria-labelledby="progress-h" className="space-y-3">
        <h2 id="progress-h" className="text-lg font-semibold">
          In Progress <span className="text-sm font-normal text-muted-foreground tabular-nums">({inProgress.length})</span>
        </h2>
        {inProgress.length ? (
          <ul className="divide-y rounded-lg border">
            {inProgress.map((c) => {
              const p = checklistProgress(c.items);
              return (
                <li key={c.id}>
                  <Link
                    href={c.person ? `/admin/people/${c.person.id}#onboarding-h` : "/admin/onboarding"}
                    className="flex items-center gap-3 px-3 py-3 hover:bg-muted/50"
                  >
                    {c.person ? <PersonAvatar person={c.person} size="sm" /> : null}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{c.person ? personName(c.person) : "Former member"}</p>
                      <p className="truncate text-xs text-muted-foreground">{c.title}</p>
                    </div>
                    <div className="w-28 shrink-0">
                      <ProgressBar value={p.percent} label={`${c.title} progress`} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nobody has an unfinished checklist.</p>
        )}
      </section>

      <section aria-labelledby="templates-h" className="space-y-3">
        <div className="space-y-1">
          <h2 id="templates-h" className="text-lg font-semibold">
            Templates
          </h2>
          <p className="text-sm text-muted-foreground">
            Reusable step lists. Assigning one to a person gives them their own copy to tick off. Assign from the
            person&apos;s page under People.
          </p>
        </div>
        {templates.length ? (
          <ul className="divide-y rounded-lg border">
            {templates.map((t) => (
              <li key={t.id}>
                <Link href={`/admin/onboarding/${t.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-muted/50">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium break-words">{t.title}</p>
                    <p className="text-xs text-muted-foreground">For {scopeLabel(t)}</p>
                  </div>
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {t.items.length} {t.items.length === 1 ? "step" : "steps"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No templates yet. Start with one for everyone.</p>
        )}

        <details className="rounded-lg border">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium select-none">New Template</summary>
          <div className="border-t p-4">
            <ActionForm action={createTemplate} className="space-y-4">
              <TemplateFields units={units} positions={positions} />
              <SubmitButton size="lg" pendingText="Creating…">
                Create Template
              </SubmitButton>
            </ActionForm>
          </div>
        </details>
      </section>
    </div>
  );
}
