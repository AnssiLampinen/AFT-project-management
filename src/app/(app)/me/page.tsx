import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AssignmentList } from "@/components/assignment-list";
import { ContactFieldInputs } from "@/components/contact-field-inputs";
import { PersonAvatar } from "@/components/person-avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { adminTabsFor } from "@/lib/auth/admin";
import { getMember } from "@/lib/auth/session";
import { check } from "@/lib/org/queries";
import { fetchPersonAssignments } from "@/lib/people-queries";
import { createClient } from "@/lib/supabase/server";
import { addContactField, deleteContactField, updateContactField, updateProfile } from "./actions";
import { DateInput } from "@/components/date-input";

export const metadata: Metadata = { title: "My profile" };

export default async function MePage() {
  const member = await getMember();
  const { person } = member;
  const showAdmin = adminTabsFor(member).length > 0;
  const supabase = await createClient();
  const [contacts, assignments] = await Promise.all([
    supabase
      .from("person_contact_fields")
      .select("id, kind, label, value, visibility")
      .eq("person_id", person.id)
      .order("created_at")
      .then(check),
    fetchPersonAssignments(supabase, person.id),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <PersonAvatar person={person} size="lg" className="size-14" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">My profile</h1>
          <p className="truncate text-sm text-muted-foreground">{person.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={`/people/${person.id}`}>Public Profile</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/notifications/settings">Notifications</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/guide">Portal Guide</Link>
          </Button>
          {showAdmin ? (
            <Button asChild variant="outline">
              <Link href="/admin">Admin</Link>
            </Button>
          ) : null}
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="ghost">
              Sign Out
            </Button>
          </form>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Your name and photo come from Google. Name, email, photo, bio and positions are visible to all members.</CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={updateProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="full_name">Full name</Label>
                <Input id="full_name" name="full_name" defaultValue={person.full_name} required maxLength={200} autoComplete="name" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="display_name">Display name (optional)</Label>
                <Input id="display_name" name="display_name" defaultValue={person.display_name ?? ""} maxLength={100} autoComplete="nickname" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bio">Bio (optional)</Label>
              <Textarea id="bio" name="bio" defaultValue={person.bio ?? ""} maxLength={2000} rows={4} />
            </div>
            <div className="space-y-1.5 sm:max-w-48">
              <Label htmlFor="joined_on">Joined the team (optional)</Label>
              <DateInput id="joined_on" name="joined_on" defaultValue={person.joined_on ?? ""} />
            </div>
            <SubmitButton size="lg">Save Profile</SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contact Details</CardTitle>
          <CardDescription>
            Optional. Each detail has its own visibility; new ones are visible only to you. Delete them any time.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {contacts.map((c) => (
            <div key={c.id} className="space-y-2 border-b pb-4">
              <ActionForm action={updateContactField.bind(null, c.id)} className="space-y-3">
                <ContactFieldInputs idPrefix={c.id} values={c} />
                <SubmitButton variant="outline">Save</SubmitButton>
              </ActionForm>
              <ActionForm action={deleteContactField.bind(null, c.id)} confirm="Delete this contact detail?">
                <SubmitButton variant="destructive" pendingText="Deleting…">
                  Delete
                </SubmitButton>
              </ActionForm>
            </div>
          ))}

          <ActionForm action={addContactField} className="space-y-3" resetOnSuccess>
            <h2 className="text-sm font-medium">Add a Contact Detail</h2>
            <ContactFieldInputs idPrefix="new" />
            <SubmitButton size="lg">Add</SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My Positions</CardTitle>
          <CardDescription>Positions are assigned by board members.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <AssignmentList items={[...assignments.primary, ...assignments.secondary]} empty="No current position." />
          {assignments.experience.length ? (
            <div className="space-y-2">
              <h2 className="text-sm font-medium">Experience</h2>
              <AssignmentList items={assignments.experience} empty="" showRange />
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
