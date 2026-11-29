import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AssignmentList } from "@/components/assignment-list";
import { ChecklistView } from "@/components/onboarding/checklist-view";
import { PersonAvatar } from "@/components/person-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { can, getMember } from "@/lib/auth/session";
import { CONTACT_KIND_LABEL, VISIBILITY_LABEL, contactHref } from "@/lib/contact";
import { TaskList } from "@/components/tasks/task-list";
import { formatDate, todayIso } from "@/lib/dates";
import { parseTaskFilter } from "@/lib/tasks/meta";
import { fetchTasks } from "@/lib/tasks/queries";
import { check } from "@/lib/org/queries";
import { fetchChecklists } from "@/lib/onboarding/queries";
import { fetchPersonAssignments } from "@/lib/people-queries";
import { personName } from "@/lib/people";
import { createClient } from "@/lib/supabase/server";
import { removeChecklist } from "../../onboarding/actions";

export const metadata: Metadata = { title: "Profile" };

export default async function PersonPage({ params }: PageProps<"/people/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  // RLS hides removed people from non-admins and filters contact fields by visibility.
  const [member, person, contacts, assignments, tasks] = await Promise.all([
    getMember(),
    supabase.from("people").select("*").eq("id", id).maybeSingle().then(check),
    supabase
      .from("person_contact_fields")
      .select("id, kind, label, value, visibility")
      .eq("person_id", id)
      .order("created_at")
      .then(check),
    fetchPersonAssignments(supabase, id),
    // "mine" is off and assignee is set, so the member id argument is unused here.
    fetchTasks(supabase, { ...parseTaskFilter({}), assignee: id }, id, []),
  ]);
  if (!person) notFound();

  const isMe = person.id === member.person.id;
  const name = personName(person);
  const managesOnboarding = can(member, "manage_onboarding");
  // Checklists are private to the person and onboarding managers (RLS).
  const checklists = isMe || managesOnboarding ? await fetchChecklists(supabase, person.id) : [];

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
            <Link href="/me">Edit Profile</Link>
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
          <h2 className="font-semibold">Also Helping</h2>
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

      {isMe || managesOnboarding ? (
        <section aria-labelledby="onboarding-h" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="onboarding-h" className="font-semibold">
              Onboarding
            </h2>
            {managesOnboarding && !person.removed_at ? (
              <Link
                href={`/onboarding/assign?person=${person.id}&back=${encodeURIComponent(`/people/${person.id}`)}`}
                className="text-sm underline-offset-4 hover:underline"
              >
                Assign checklists
              </Link>
            ) : null}
          </div>
          {checklists.length ? (
            <div className="space-y-4">
              {checklists.map((c) => (
                <ChecklistView
                  key={c.id}
                  title={c.title}
                  steps={c.items}
                  canTick
                  headingLevel={3}
                  footer={
                    managesOnboarding ? (
                      <ActionForm
                        action={removeChecklist.bind(null, c.id, person.id)}
                        confirm={`Remove “${c.title}” from ${name}? Their progress is lost.`}
                      >
                        <SubmitButton variant="link" size="sm" className="h-auto px-0 text-xs text-muted-foreground" pendingText="Removing…">
                          Remove Checklist
                        </SubmitButton>
                      </ActionForm>
                    ) : null
                  }
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No onboarding checklists.</p>
          )}
        </section>
      ) : null}

      <section aria-labelledby="tasks-h" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="tasks-h" className="font-semibold">
            Open Tasks <span className="text-sm font-normal text-muted-foreground tabular-nums">({tasks.length})</span>
          </h2>
          {tasks.length ? (
            <Link href={`/tasks?mine=0&assignee=${person.id}`} className="text-sm underline-offset-4 hover:underline">
              View in Tasks
            </Link>
          ) : null}
        </div>
        <TaskList tasks={tasks.slice(0, 10)} today={todayIso()} empty="No open tasks." />
      </section>
    </div>
  );
}
