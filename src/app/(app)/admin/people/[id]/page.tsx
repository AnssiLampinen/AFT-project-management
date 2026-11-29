import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NativeSelect } from "@/components/native-select";
import { PersonAvatar } from "@/components/person-avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChecklistView } from "@/components/onboarding/checklist-view";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { can, getMember } from "@/lib/auth/session";
import { Constants } from "@/lib/database.types";
import { formatMonthRange, todayIso } from "@/lib/dates";
import { check, fetchOrg } from "@/lib/org/queries";
import { flattenPositions } from "@/lib/org/tree";
import { fetchChecklists } from "@/lib/onboarding/queries";
import { fetchPersonAssignments, type PersonAssignment } from "@/lib/people-queries";
import { personName } from "@/lib/people";
import { uuid } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { DateInput } from "@/components/date-input";
import {
  createAssignment,
  deleteAssignment,
  deleteMember,
  endAssignment,
  grantPermission,
  revokePermission,
  setMemberRemoved,
} from "../../actions";
import { removeChecklist } from "@/app/(app)/onboarding/actions";

export const metadata: Metadata = { title: "Admin · Member" };

const PERMISSION_HELP: Record<string, string> = {
  admin: "Everything, including granting permissions",
  manage_org: "Edit units, positions and assignments",
  manage_tasks: "Edit or delete any task and milestone",
  manage_parts: "Edit any part request, change sourcing status",
  manage_partners: "Manage partner companies and owners",
  manage_onboarding: "Edit onboarding templates, assign checklists",
};

export default async function AdminPersonPage({ params }: PageProps<"/admin/people/[id]">) {
  const member = await getMember();
  const isAdmin = can(member, "admin");
  const canOrg = can(member, "manage_org");
  const canOnboarding = can(member, "manage_onboarding");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [person, perms, assignments, org, checklists] = await Promise.all([
    supabase.from("people").select("*").eq("id", id).maybeSingle().then(check),
    supabase.from("person_permissions").select("permission").eq("person_id", id).then(check),
    fetchPersonAssignments(supabase, id),
    fetchOrg(supabase),
    // Checklists are private to the person and onboarding managers (RLS).
    canOnboarding ? fetchChecklists(supabase, id) : Promise.resolve([]),
  ]);
  if (!person) notFound();

  const granted = new Set(perms.map((p) => p.permission));
  const isSelf = person.id === member.person.id;
  const current = [...assignments.primary, ...assignments.secondary];
  const positions = flattenPositions(org.tree);

  return (
    <div className="space-y-6">
      <p className="text-sm">
        <Link href="/admin/people" className="text-muted-foreground hover:text-foreground">
          ← All people
        </Link>
      </p>

      <div className="flex items-center gap-4">
        <PersonAvatar person={person} size="lg" className="size-14" />
        <div className="min-w-0">
          <h2 className="text-xl font-semibold break-words">{personName(person)}</h2>
          <p className="truncate text-sm text-muted-foreground">{person.email}</p>
          {person.removed_at ? <Badge variant="destructive">Removed</Badge> : null}
        </div>
      </div>

      {!person.removed_at && assignments.primary.length === 0 ? (
        <Alert>
          <AlertDescription>This member has no current primary position.</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Positions</CardTitle>
          <CardDescription>Ending an assignment keeps it on the profile as experience.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {current.length ? (
            <ul className="space-y-3">
              {current.map((a) => (
                <AssignmentRow key={a.id} a={a} canEnd={canOrg} canDelete={isAdmin} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No current positions.</p>
          )}

          {canOrg && !person.removed_at ? (
            <ActionForm action={createAssignment} className="space-y-3 border-t pt-4" resetOnSuccess>
              <h3 className="text-sm font-medium">Assign a Position</h3>
              <input type="hidden" name="person_id" value={person.id} />
              <div className="grid gap-3 sm:grid-cols-[1fr_9rem_10rem]">
                <div className="space-y-1.5">
                  <Label htmlFor="position_id">Position</Label>
                  <NativeSelect id="position_id" name="position_id" required defaultValue="">
                    <option value="" disabled>
                      Choose…
                    </option>
                    {positions.map((p) => (
                      <option key={p.position.id} value={p.position.id}>
                        {p.unitPath.map((u) => u.name).join(" › ")}: {p.position.title}
                        {p.isOpen ? " (open)" : ""}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="kind">Kind</Label>
                  <NativeSelect id="kind" name="kind" defaultValue={assignments.primary.length ? "secondary" : "primary"}>
                    {Constants.public.Enums.assignment_kind.map((k) => (
                      <option key={k} value={k}>
                        {k === "primary" ? "Primary (home)" : "Secondary (helping)"}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="started_on">Start date</Label>
                  <DateInput id="started_on" name="started_on" required defaultValue={todayIso()} />
                </div>
              </div>
              <SubmitButton size="lg">Assign</SubmitButton>
            </ActionForm>
          ) : null}

          {assignments.experience.length ? (
            <div className="space-y-2 border-t pt-4">
              <h3 className="text-sm font-medium">Experience</h3>
              <ul className="space-y-3">
                {assignments.experience.map((a) => (
                  <AssignmentRow key={a.id} a={a} canEnd={false} canDelete={isAdmin} />
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {isAdmin ? (
        <Card>
          <CardHeader>
            <CardTitle>Permissions</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {Constants.public.Enums.app_permission.map((perm) => (
                <li key={perm} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="font-mono text-sm">{perm}</p>
                    <p className="text-xs text-muted-foreground">{PERMISSION_HELP[perm]}</p>
                  </div>
                  {granted.has(perm) ? (
                    <ActionForm
                      action={revokePermission.bind(null, person.id, perm)}
                      confirm={isSelf && perm === "admin" ? "Revoke your own admin permission?" : undefined}
                      className="flex flex-col items-end"
                    >
                      <SubmitButton variant="destructive" pendingText="Revoking…">
                        Revoke
                      </SubmitButton>
                    </ActionForm>
                  ) : (
                    <ActionForm action={grantPermission} className="flex flex-col items-end">
                      <input type="hidden" name="person_id" value={person.id} />
                      <input type="hidden" name="permission" value={perm} />
                      <SubmitButton variant="outline" pendingText="Granting…" disabled={Boolean(person.removed_at)}>
                        Grant
                      </SubmitButton>
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {canOnboarding ? (
        <Card>
          <CardHeader>
            <CardTitle id="onboarding-h">Onboarding</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {checklists.length ? (
              checklists.map((c) => (
                <ChecklistView
                  key={c.id}
                  title={c.title}
                  steps={c.items}
                  canTick
                  headingLevel={3}
                  footer={
                    <ActionForm
                      action={removeChecklist.bind(null, c.id, person.id)}
                      confirm={`Remove “${c.title}” from ${personName(person)}? Their progress is lost.`}
                    >
                      <SubmitButton variant="link" size="sm" className="h-auto px-0 text-xs text-muted-foreground" pendingText="Removing…">
                        Remove Checklist
                      </SubmitButton>
                    </ActionForm>
                  }
                />
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No onboarding checklists.</p>
            )}
            {!person.removed_at ? (
              <Button asChild variant="outline">
                <Link href={`/admin/onboarding/assign?person=${person.id}&back=${encodeURIComponent(`/admin/people/${person.id}`)}`}>
                  Assign Checklists
                </Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {isAdmin && !isSelf ? (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle>Remove Member</CardTitle>
            <CardDescription>
              Removing blocks access and hides them from the directory, but keeps their history. Deleting erases the
              person and all their data permanently (GDPR request).
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {person.removed_at ? (
              <ActionForm action={setMemberRemoved.bind(null, person.id, false)}>
                <SubmitButton variant="outline">Restore Member</SubmitButton>
              </ActionForm>
            ) : (
              <ActionForm
                action={setMemberRemoved.bind(null, person.id, true)}
                confirm={`Remove ${personName(person)}? They lose access immediately.`}
              >
                <SubmitButton variant="destructive" pendingText="Removing…">
                  Remove Member
                </SubmitButton>
              </ActionForm>
            )}
            <ActionForm
              action={deleteMember.bind(null, person.id)}
              confirm={`Permanently delete ${personName(person)} and all their data? This cannot be undone.`}
            >
              <SubmitButton variant="destructive" pendingText="Deleting…">
                Delete Permanently
              </SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function AssignmentRow({ a, canEnd, canDelete }: { a: PersonAssignment; canEnd: boolean; canDelete: boolean }) {
  return (
    <li className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm">
          <span className="font-medium">{a.position.title}</span>
          <span className="text-muted-foreground"> · {a.unit.name}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {a.kind === "primary" ? "Primary" : "Secondary"} · {formatMonthRange(a.started_on, a.ended_on)}
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-2">
        {canEnd ? (
          <ActionForm action={endAssignment.bind(null, a.id)} className="flex flex-wrap items-center gap-2">
            <Label htmlFor={`end-${a.id}`} className="sr-only">
              End date
            </Label>
            <DateInput id={`end-${a.id}`} name="ended_on" defaultValue={todayIso()} className="w-40" />
            <SubmitButton variant="outline" pendingText="Ending…">
              End
            </SubmitButton>
          </ActionForm>
        ) : null}
        {canDelete ? (
          <ActionForm
            action={deleteAssignment.bind(null, a.id)}
            confirm="Delete this assignment entirely? Use this only to fix mistakes; ending keeps it as experience."
          >
            <SubmitButton variant="ghost" pendingText="Deleting…">
              Delete
            </SubmitButton>
          </ActionForm>
        ) : null}
      </div>
    </li>
  );
}
