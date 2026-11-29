import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NativeSelect } from "@/components/native-select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { requirePermission } from "@/lib/auth/session";
import { todayIso } from "@/lib/dates";
import { parseOpenParam } from "@/lib/org/chart";
import { check, currentAssignmentFilter } from "@/lib/org/queries";
import { personName } from "@/lib/people";
import { uuid } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { DateInput } from "@/components/date-input";
import { quickAssign } from "@/app/(app)/org/actions";

export const metadata: Metadata = { title: "Assign Position" };

/** Opened from the + avatar on a vacant card in the org chart or tree (?view=tree returns to the tree). */
export default async function OrgAssignPage({ searchParams }: PageProps<"/admin/org/assign">) {
  await requirePermission("manage_org");
  const params = await searchParams;
  const positionId =
    typeof params.position === "string" && uuid.safeParse(params.position).success ? params.position : null;
  if (!positionId) notFound();
  const open = parseOpenParam(params.open).join(",");
  const back = params.view === "tree" ? "/admin/org?view=tree" : open ? `/admin/org?open=${open}` : "/admin/org";

  const supabase = await createClient();
  const [position, people, primaries] = await Promise.all([
    supabase
      .from("positions")
      .select("id, title, unit:units!positions_unit_id_fkey(name)")
      .eq("id", positionId)
      .maybeSingle()
      .then(check),
    supabase
      .from("people")
      .select("id, full_name, display_name")
      .is("removed_at", null)
      .order("full_name")
      .then(check),
    // People who already have a primary position: listed last, defaulting to "helping".
    supabase
      .from("assignments")
      .select("person_id")
      .eq("kind", "primary")
      .or(currentAssignmentFilter())
      .then(check),
  ]);
  if (!position) notFound();

  const hasPrimary = new Set(primaries.map((a) => a.person_id));
  const free = people.filter((p) => !hasPrimary.has(p.id));
  const busy = people.filter((p) => hasPrimary.has(p.id));

  return (
    <div className="max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href={back} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Org Chart
        </Link>
        <h2 className="text-xl font-semibold text-balance">Assign {position.title}</h2>
        {position.unit ? <p className="text-sm text-muted-foreground">{position.unit.name}</p> : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Who takes this role?</CardTitle>
          <CardDescription>
            Primary is their main role. Choose “Helping” for someone who already has a main role elsewhere.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={quickAssign.bind(null, position.id, back)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="person_id">Person</Label>
              <NativeSelect id="person_id" name="person_id" required defaultValue="">
                <option value="" disabled>
                  Pick a member…
                </option>
                {free.length ? (
                  <optgroup label="No main role yet">
                    {free.map((p) => (
                      <option key={p.id} value={p.id}>
                        {personName(p)}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {busy.length ? (
                  <optgroup label="Already has a main role">
                    {busy.map((p) => (
                      <option key={p.id} value={p.id}>
                        {personName(p)}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </NativeSelect>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="kind">Role type</Label>
                <NativeSelect id="kind" name="kind" defaultValue="primary">
                  <option value="primary">Primary (main role)</option>
                  <option value="secondary">Helping (secondary)</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="started_on">Start date</Label>
                <DateInput id="started_on" name="started_on" required defaultValue={todayIso()} />
              </div>
            </div>
            <SubmitButton size="lg" pendingText="Assigning…">
              Assign
            </SubmitButton>
          </ActionForm>
          <p className="mt-4 text-xs text-muted-foreground">
            Not in the list? Add new members in{" "}
            <Link href="/admin/people" className="underline underline-offset-4">
              Admin › People
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
