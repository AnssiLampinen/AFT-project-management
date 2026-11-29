import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requirePermission } from "@/lib/auth/session";
import { parseOpenParam } from "@/lib/org/chart";
import { check } from "@/lib/org/queries";
import { uuid } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { quickAddPosition, quickAddSubteam, quickLeadAdd } from "@/app/(app)/org/actions";

export const metadata: Metadata = { title: "Add to Team" };

/**
 * Opened from the + at the end of an org chart row.
 * ?unit= the team the row shows (for the board row: a board unit), ?top=1 for the board row,
 * ?open= the chart's open chain up to that row (to return to the same view), or ?view=tree.
 */
export default async function OrgAddPage({ searchParams }: PageProps<"/admin/org/add">) {
  await requirePermission("manage_org");
  const params = await searchParams;
  const idParam = (v: string | string[] | undefined) =>
    typeof v === "string" && uuid.safeParse(v).success ? v : null;
  const unitId = idParam(params.unit);
  const leadId = idParam(params.lead);
  const top = params.top === "1";
  // From the tree view, every form goes back to the tree ("~tree" is the actions' marker for it).
  const fromTree = params.view === "tree";
  const open = fromTree ? "~tree" : parseOpenParam(params.open).join(",");
  const back = fromTree ? "/admin/org?view=tree" : open ? `/admin/org?open=${open}` : "/admin/org";

  const supabase = await createClient();
  if (leadId) return <LeadTeamForm positionId={leadId} open={open} back={back} />;
  if (!unitId) notFound();
  const unit = await supabase.from("units").select("id, name, kind").eq("id", unitId).maybeSingle().then(check);
  if (!unit) notFound();

  const teamName = top ? "the board" : unit.name;

  return (
    <div className="max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href={back} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Org Chart
        </Link>
        <h2 className="text-xl font-semibold text-balance">Add to {top ? "Board" : unit.name}</h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New Position</CardTitle>
          <CardDescription>A role in {teamName}. Shown as an open card until someone is assigned.</CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={quickAddPosition.bind(null, unit.id, open)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pos-title">Title</Label>
              <Input id="pos-title" name="title" required maxLength={150} placeholder="e.g. Suspension Engineer…" autoComplete="off" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pos-max">Max people (optional)</Label>
                <Input id="pos-max" name="max_holders" type="number" inputMode="numeric" min={1} placeholder="Unlimited" autoComplete="off" />
              </div>
              <div className="flex items-center gap-2 sm:pt-6">
                <input id="pos-lead" name="is_lead" type="checkbox" className="size-4 accent-primary" />
                <Label htmlFor="pos-lead">Lead position</Label>
              </div>
            </div>
            <SubmitButton size="lg" pendingText="Adding…">
              Add Position
            </SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>New {top ? "Team" : "Subteam"}</CardTitle>
          <CardDescription>
            {top
              ? "A top-level team. Give it a lead position on the board so it opens from that card."
              : `A team inside ${unit.name}. Its lead position goes in ${unit.name} and opens the subteam in the chart.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm
            action={quickAddSubteam.bind(null, top ? null : unit.id, unit.id, open)}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="team-name">Name</Label>
              <Input id="team-name" name="name" required maxLength={100} placeholder="e.g. Low Voltage…" autoComplete="off" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="team-lead">Lead position title (optional)</Label>
              <Input id="team-lead" name="lead_title" maxLength={150} placeholder="e.g. Low Voltage Lead…" autoComplete="off" />
            </div>
            <SubmitButton size="lg" pendingText="Adding…">
              Add {top ? "Team" : "Subteam"}
            </SubmitButton>
          </ActionForm>
          <p className="mt-4 text-xs text-muted-foreground">
            Color, description and other details are in{" "}
            <Link href="/admin/units" className="underline underline-offset-4">
              Admin › Units &amp; Positions
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

/** "Marketing Manager" -> "Marketing", "Battery Lead" -> "Battery". */
function suggestedTeamName(title: string): string {
  const base = title.replace(/\s+(manager|lead|leader|captain|director|head)$/i, "").trim();
  return base && base !== title ? base : `${title} Team`;
}

function TeamNameInput({ idPrefix, defaultValue }: { idPrefix: string; defaultValue: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`${idPrefix}-team`}>Team name</Label>
      <Input id={`${idPrefix}-team`} name="team_name" required maxLength={100} defaultValue={defaultValue} autoComplete="off" />
    </div>
  );
}

/** For a lead position without a team: its team is created along with what's added. */
async function LeadTeamForm({ positionId, open, back }: { positionId: string; open: string; back: string }) {
  const supabase = await createClient();
  const position = await supabase
    .from("positions")
    .select("id, title, leads_unit_id, unit:units!positions_unit_id_fkey(name, kind)")
    .eq("id", positionId)
    .maybeSingle()
    .then(check);
  if (!position?.unit) notFound();
  const teamName = suggestedTeamName(position.title);
  const where =
    position.unit.kind === "board" ? "as a top-level team" : `inside ${position.unit.name}`;

  return (
    <div className="max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href={back} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Org Chart
        </Link>
        <h2 className="text-xl font-semibold text-balance">Add to {position.title}&apos;s Team</h2>
        {!position.leads_unit_id ? (
          <p className="text-sm text-muted-foreground">
            {position.title} has no team yet. Adding a position or subteam also creates the team ({where}).
          </p>
        ) : null}
      </div>
      {position.leads_unit_id ? (
        <p className="text-muted-foreground">
          This position already leads a team. Use the + in that team&apos;s row in the{" "}
          <Link href={back} className="underline underline-offset-4">
            org chart
          </Link>
          .
        </p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>New Position</CardTitle>
              <CardDescription>A role in {position.title}&apos;s team.</CardDescription>
            </CardHeader>
            <CardContent>
              <ActionForm action={quickLeadAdd.bind(null, position.id, open, "position")} className="space-y-4">
                <TeamNameInput idPrefix="pos" defaultValue={teamName} />
                <div className="space-y-1.5">
                  <Label htmlFor="lead-pos-title">Position title</Label>
                  <Input id="lead-pos-title" name="title" required maxLength={150} placeholder="e.g. Social Media Coordinator…" autoComplete="off" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="lead-pos-max">Max people (optional)</Label>
                    <Input id="lead-pos-max" name="max_holders" type="number" inputMode="numeric" min={1} placeholder="Unlimited" autoComplete="off" />
                  </div>
                  <div className="flex items-center gap-2 sm:pt-6">
                    <input id="lead-pos-lead" name="is_lead" type="checkbox" className="size-4 accent-primary" />
                    <Label htmlFor="lead-pos-lead">Lead position</Label>
                  </div>
                </div>
                <SubmitButton size="lg" pendingText="Adding…">
                  Add Position
                </SubmitButton>
              </ActionForm>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>New Subteam</CardTitle>
              <CardDescription>
                A smaller team inside {position.title}&apos;s team. Its lead position opens it in the chart.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ActionForm action={quickLeadAdd.bind(null, position.id, open, "subteam")} className="space-y-4">
                <TeamNameInput idPrefix="sub" defaultValue={teamName} />
                <div className="space-y-1.5">
                  <Label htmlFor="lead-sub-name">Subteam name</Label>
                  <Input id="lead-sub-name" name="name" required maxLength={100} placeholder="e.g. Content…" autoComplete="off" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lead-sub-lead">Subteam lead title (optional)</Label>
                  <Input id="lead-sub-lead" name="lead_title" maxLength={150} placeholder="e.g. Content Lead…" autoComplete="off" />
                </div>
                <SubmitButton size="lg" pendingText="Adding…">
                  Add Subteam
                </SubmitButton>
              </ActionForm>
            </CardContent>
          </Card>

          <details className="rounded-lg border">
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium select-none">Only Create the Team</summary>
            <ActionForm action={quickLeadAdd.bind(null, position.id, open, "team")} className="space-y-4 border-t p-4">
              <TeamNameInput idPrefix="only" defaultValue={teamName} />
              <SubmitButton pendingText="Creating…">Create Team</SubmitButton>
            </ActionForm>
          </details>
        </>
      )}
    </div>
  );
}
