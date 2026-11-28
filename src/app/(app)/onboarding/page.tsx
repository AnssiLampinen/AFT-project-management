import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { ChecklistView } from "@/components/onboarding/checklist-view";
import { PersonAvatar } from "@/components/person-avatar";
import { ProgressBar } from "@/components/tasks/task-bits";
import { Button } from "@/components/ui/button";
import { can, getMember } from "@/lib/auth/session";
import { checklistProgress } from "@/lib/onboarding/meta";
import { fetchChecklists } from "@/lib/onboarding/queries";
import { check } from "@/lib/org/queries";
import { personName } from "@/lib/people";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Onboarding" };

export default async function OnboardingPage() {
  const member = await getMember();
  const manages = can(member, "manage_onboarding");
  const supabase = await createClient();
  const [mine, others] = await Promise.all([
    fetchChecklists(supabase, member.person.id),
    // Managers can read every checklist (RLS); show the ones still in progress.
    manages
      ? supabase
          .from("onboarding_checklists")
          .select(
            `id, title, person:people!onboarding_checklists_person_id_fkey(id, full_name, display_name, avatar_url),
             items:onboarding_checklist_items(done_at)`,
          )
          .is("completed_at", null)
          .neq("person_id", member.person.id)
          .order("created_at", { ascending: false })
          .limit(200)
          .then(check)
      : [],
  ]);
  const open = mine.filter((c) => !c.completed_at);
  const done = mine.filter((c) => c.completed_at);

  return (
    <div className="max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Onboarding</h1>
          <p className="text-sm text-muted-foreground">Steps to get you started in the team.</p>
        </div>
        {manages ? (
          <Button asChild variant="outline" size="lg">
            <Link href="/onboarding/templates">
              <ClipboardList aria-hidden="true" />
              Templates
            </Link>
          </Button>
        ) : null}
      </div>

      {open.length ? (
        <div className="space-y-4">
          {open.map((c) => (
            <ChecklistView key={c.id} title={c.title} steps={c.items} canTick />
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          {done.length
            ? "All done. Nice work!"
            : "No onboarding checklist for you yet. Your team lead or the board assigns one when you join."}
        </p>
      )}

      {done.length ? (
        <details className="rounded-lg border">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium select-none">
            Finished checklists ({done.length})
          </summary>
          <div className="space-y-4 border-t p-4">
            {done.map((c) => (
              <ChecklistView key={c.id} title={c.title} steps={c.items} canTick headingLevel={3} />
            ))}
          </div>
        </details>
      ) : null}

      {manages ? (
        <section aria-labelledby="others-h" className="space-y-3">
          <h2 id="others-h" className="text-lg font-semibold">
            In Progress{" "}
            <span className="text-sm font-normal text-muted-foreground tabular-nums">({others.length})</span>
          </h2>
          {others.length ? (
            <ul className="divide-y rounded-lg border">
              {others.map((c) => {
                const p = checklistProgress(c.items);
                return (
                  <li key={c.id}>
                    <Link
                      href={c.person ? `/people/${c.person.id}#onboarding-h` : "/onboarding"}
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
            <p className="text-sm text-muted-foreground">Nobody else has an unfinished checklist.</p>
          )}
        </section>
      ) : null}
    </div>
  );
}
