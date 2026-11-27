import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PersonAvatar } from "@/components/person-avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { can, getMember } from "@/lib/auth/session";
import { check, currentAssignmentFilter } from "@/lib/org/queries";
import { personName } from "@/lib/people";
import { createClient } from "@/lib/supabase/server";
import { createMember } from "../actions";

export const metadata: Metadata = { title: "Admin · People" };

export default async function AdminPeoplePage() {
  const member = await getMember();
  const isAdmin = can(member, "admin");
  const supabase = await createClient();

  const [people, perms, primaries] = await Promise.all([
    supabase
      .from("people")
      .select("id, full_name, display_name, email, avatar_url, removed_at, user_id")
      .order("full_name")
      .then(check),
    // RLS: only admins can read other people's permissions.
    supabase.from("person_permissions").select("person_id, permission").then(check),
    supabase
      .from("assignments")
      .select("person_id")
      .eq("kind", "primary")
      .or(currentAssignmentFilter())
      .then(check),
  ]);

  const permsByPerson = new Map<string, string[]>();
  for (const p of perms) permsByPerson.set(p.person_id, [...(permsByPerson.get(p.person_id) ?? []), p.permission]);
  const hasPrimary = new Set(primaries.map((a) => a.person_id));

  return (
    <div className="space-y-6">
      {isAdmin ? (
        <Card>
          <CardHeader>
            <CardTitle>Add Member</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">
              Optional: members are also added automatically when they first sign in. Adding them here lets you
              assign positions in advance.
            </p>
            <ActionForm action={createMember} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" resetOnSuccess>
              <div className="space-y-1.5">
                <Label htmlFor="new-email">Email</Label>
                <Input
                  id="new-email"
                  name="email"
                  type="email"
                  required
                  placeholder="firstname.lastname@aaltoformulateam.fi…"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-name">Full name</Label>
                <Input id="new-name" name="full_name" required maxLength={200} autoComplete="off" />
              </div>
              <SubmitButton size="lg">Add</SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
      ) : null}

      <ul className="divide-y rounded-lg border">
        {people.map((p) => (
          <li key={p.id}>
            <Link href={`/admin/people/${p.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-muted/50">
              <PersonAvatar person={p} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{personName(p)}</p>
                <p className="truncate text-sm text-muted-foreground">{p.email}</p>
              </div>
              <div className="flex flex-wrap justify-end gap-1">
                {p.removed_at ? <Badge variant="destructive">Removed</Badge> : null}
                {!p.removed_at && !p.user_id ? <Badge variant="outline">Not signed in yet</Badge> : null}
                {!p.removed_at && !hasPrimary.has(p.id) ? <Badge variant="outline">No primary</Badge> : null}
                {(permsByPerson.get(p.id) ?? []).map((perm) => (
                  <Badge key={perm} variant="secondary">
                    {perm}
                  </Badge>
                ))}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
