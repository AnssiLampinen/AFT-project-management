import type { Metadata } from "next";
import { SECTIONS, SectionHeader } from "@/components/section-header";
import { ChecklistView } from "@/components/onboarding/checklist-view";
import { getMember } from "@/lib/auth/session";
import { fetchChecklists } from "@/lib/onboarding/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Onboarding" };

export default async function OnboardingPage() {
  const member = await getMember();
  const supabase = await createClient();
  const mine = await fetchChecklists(supabase, member.person.id);
  const open = mine.filter((c) => !c.completed_at);
  const done = mine.filter((c) => c.completed_at);

  return (
    <div className="space-y-6">
      <SectionHeader title="Team" tabs={SECTIONS.team} active="onboarding" />

      {open.length ? (
        <div className="space-y-4">
          {open.map((c) => (
            <ChecklistView key={c.id} title={c.title} steps={c.items} canTick />
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          {done.length
            ? "All your checklists are done."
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

    </div>
  );
}
