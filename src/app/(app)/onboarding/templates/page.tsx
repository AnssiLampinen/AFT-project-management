import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { TemplateFields } from "@/components/onboarding/template-fields";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePermission } from "@/lib/auth/session";
import { scopeLabel } from "@/lib/onboarding/meta";
import { fetchPositionOptions, fetchTemplates } from "@/lib/onboarding/queries";
import { fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { createTemplate } from "../actions";

export const metadata: Metadata = { title: "Onboarding Templates" };

export default async function TemplatesPage() {
  await requirePermission("manage_onboarding");
  const supabase = await createClient();
  const [templates, { options: units }, positions] = await Promise.all([
    fetchTemplates(supabase),
    fetchUnitOptions(supabase),
    fetchPositionOptions(supabase),
  ]);

  return (
    <div className="max-w-3xl space-y-8">
      <div className="space-y-1">
        <Link href="/onboarding" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Onboarding
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Onboarding Templates</h1>
        <p className="text-sm text-muted-foreground">
          Reusable step lists. Assigning one to a person gives them their own copy to tick off.
        </p>
      </div>

      {templates.length ? (
        <ul className="divide-y rounded-lg border">
          {templates.map((t) => (
            <li key={t.id}>
              <Link href={`/onboarding/templates/${t.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-muted/50">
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

      <Card>
        <CardHeader>
          <CardTitle>New Template</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={createTemplate} className="space-y-4">
            <TemplateFields units={units} positions={positions} />
            <SubmitButton size="lg" pendingText="Creating…">
              Create Template
            </SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>
    </div>
  );
}
