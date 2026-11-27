import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AssignmentList } from "@/components/assignment-list";
import { PersonAvatar } from "@/components/person-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getMember } from "@/lib/auth/session";
import { CONTACT_KIND_LABEL, VISIBILITY_LABEL, contactHref } from "@/lib/contact";
import { formatDate } from "@/lib/dates";
import { check } from "@/lib/org/queries";
import { fetchPersonAssignments } from "@/lib/people-queries";
import { personName } from "@/lib/people";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profile" };

export default async function PersonPage({ params }: PageProps<"/people/[id]">) {
  const member = await getMember();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  // RLS hides removed people from non-admins and filters contact fields by visibility.
  const [person, contacts, assignments] = await Promise.all([
    supabase.from("people").select("*").eq("id", id).maybeSingle().then(check),
    supabase
      .from("person_contact_fields")
      .select("id, kind, label, value, visibility")
      .eq("person_id", id)
      .order("created_at")
      .then(check),
    fetchPersonAssignments(supabase, id),
  ]);
  if (!person) notFound();

  const isMe = person.id === member.person.id;
  const name = personName(person);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <PersonAvatar person={person} size="lg" className="size-16" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight break-words">{name}</h1>
          {person.display_name && person.display_name !== person.full_name ? (
            <p className="text-sm text-muted-foreground">{person.full_name}</p>
          ) : null}
          <p className="text-sm">
            <a href={`mailto:${person.email}`} className="underline-offset-4 hover:underline">
              {person.email}
            </a>
          </p>
          {person.removed_at ? <Badge variant="destructive">Removed</Badge> : null}
        </div>
        {isMe ? (
          <Button asChild variant="outline" size="lg">
            <Link href="/me">Edit profile</Link>
          </Button>
        ) : null}
      </div>

      {person.bio ? <p className="max-w-prose whitespace-pre-line">{person.bio}</p> : null}

      <div className="grid gap-8 md:grid-cols-2">
        <section className="space-y-2">
          <h2 className="font-semibold">Positions</h2>
          <AssignmentList items={assignments.primary} empty="No current position." />
        </section>

        <section className="space-y-2">
          <h2 className="font-semibold">Also helping</h2>
          <AssignmentList items={assignments.secondary} empty="No secondary positions." />
        </section>

        <section className="space-y-2">
          <h2 className="font-semibold">Experience</h2>
          <AssignmentList items={assignments.experience} empty="No past positions yet." showRange />
        </section>

        <section className="space-y-2">
          <h2 className="font-semibold">Contact</h2>
          {contacts.length ? (
            <dl className="space-y-1.5 text-sm">
              {contacts.map((c) => {
                const href = contactHref(c.kind, c.value);
                return (
                  <div key={c.id} className="flex flex-wrap gap-x-2">
                    <dt className="text-muted-foreground">{c.label || CONTACT_KIND_LABEL[c.kind]}</dt>
                    <dd className="min-w-0 break-words">
                      {href ? (
                        <a href={href} className="underline-offset-4 hover:underline" rel="noopener noreferrer">
                          {c.value}
                        </a>
                      ) : (
                        c.value
                      )}
                      {isMe ? (
                        <span className="ml-2 text-xs text-muted-foreground">
                          ({VISIBILITY_LABEL[c.visibility]})
                        </span>
                      ) : null}
                    </dd>
                  </div>
                );
              })}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">No shared contact details.</p>
          )}
          {person.joined_on ? (
            <p className="text-sm text-muted-foreground">Joined {formatDate(person.joined_on)}</p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
