import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePermission } from "@/lib/auth/session";
import { scopeLabel } from "@/lib/onboarding/meta";
import { suggestTemplates } from "@/lib/onboarding/queries";
import { check } from "@/lib/org/queries";
import { personName } from "@/lib/people";
import { uuid } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { assignTemplates } from "@/app/(app)/onboarding/actions";

export const metadata: Metadata = { title: "Assign Onboarding" };

/**
 * Shown after someone gets their first primary position (and from their profile):
 * the templates that fit them, ready to assign in one go.
 */
export default async function AssignOnboardingPage({ searchParams }: PageProps<"/admin/onboarding/assign">) {
  await requirePermission("manage_onboarding");
  const params = await searchParams;
  const personId = typeof params.person === "string" && uuid.safeParse(params.person).success ? params.person : null;
  if (!personId) notFound();
  const back =
    typeof params.back === "string" && params.back.startsWith("/") && !params.back.startsWith("//")
      ? params.back
      : `/admin/people/${personId}`;

  const supabase = await createClient();
  const [person, suggestions] = await Promise.all([
    supabase.from("people").select("id, full_name, display_name").eq("id", personId).maybeSingle().then(check),
    suggestTemplates(supabase, personId),
  ]);
  if (!person) notFound();
  const name = personName(person);

  return (
    <div className="max-w-xl space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold text-balance">Onboarding for {name}</h2>
        <p className="text-sm text-muted-foreground">
          These checklists fit {name}&apos;s positions. Pick the ones to assign.
        </p>
      </div>

      {suggestions.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Suggested Checklists</CardTitle>
            <CardDescription>{name} gets a notification and sees them under Onboarding.</CardDescription>
          </CardHeader>
          <CardContent>
            <ActionForm action={assignTemplates.bind(null, person.id, back)} className="space-y-4">
              <fieldset className="space-y-2">
                <legend className="sr-only">Checklists</legend>
                {suggestions.map((t) => (
                  <label key={t.id} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-checked:border-primary">
                    <input type="checkbox" name="template_id" value={t.id} defaultChecked className="mt-0.5 size-5 accent-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{t.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        For {scopeLabel(t)} · {t.items.length} {t.items.length === 1 ? "step" : "steps"}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="flex flex-wrap gap-2">
                <SubmitButton size="lg" pendingText="Assigning…">
                  Assign Selected
                </SubmitButton>
                <Button asChild variant="ghost" size="lg">
                  <Link href={back}>Skip</Link>
                </Button>
              </div>
            </ActionForm>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            No unassigned templates fit {name}.{" "}
            <Link href="/admin/onboarding" className="underline underline-offset-4">
              Manage templates
            </Link>
            .
          </p>
          <Button asChild variant="outline">
            <Link href={back}>Continue</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
