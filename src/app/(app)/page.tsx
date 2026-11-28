import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getMember } from "@/lib/auth/session";
import { flattenPositions } from "@/lib/org/tree";
import { fetchOrg } from "@/lib/org/queries";
import { ProgressBar } from "@/components/tasks/task-bits";
import { checklistProgress } from "@/lib/onboarding/meta";
import { fetchChecklists } from "@/lib/onboarding/queries";
import { fetchObligations } from "@/lib/partners/queries";
import { fetchPersonAssignments } from "@/lib/people-queries";
import { personName } from "@/lib/people";
import { createClient } from "@/lib/supabase/server";
import { TaskList } from "@/components/tasks/task-list";
import { formatDate, todayIso } from "@/lib/dates";
import { parseTaskFilter } from "@/lib/tasks/meta";
import { fetchTasks } from "@/lib/tasks/queries";

export default async function DashboardPage() {
  const member = await getMember();
  const supabase = await createClient();
  const [mine, org, myTasks, checklists, myObligations] = await Promise.all([
    fetchPersonAssignments(supabase, member.person.id),
    fetchOrg(supabase),
    fetchTasks(supabase, { ...parseTaskFilter({}), mine: true }, member.person.id, []),
    fetchChecklists(supabase, member.person.id),
    fetchObligations(supabase, { responsibleId: member.person.id, openOnly: true }),
  ]);
  const openChecklists = checklists.filter((c) => !c.completed_at);
  const openCount = flattenPositions(org.tree).filter((p) => p.isOpen).length;
  const current = [...mine.primary, ...mine.secondary];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-balance">
        Hi, {personName(member.person).split(" ")[0]}
      </h1>

      {mine.primary.length === 0 ? (
        <Alert>
          <AlertTitle>No Team Position Yet</AlertTitle>
          <AlertDescription>
            You don&apos;t have a primary position. Ask your team lead or a board member to assign you.
          </AlertDescription>
        </Alert>
      ) : null}

      {myObligations.length ? (
        <section aria-labelledby="my-obligations-h" className="space-y-3 rounded-lg border p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="my-obligations-h" className="text-lg font-semibold">
              Owed to Partners
            </h2>
            <Link href="/partners/obligations" className="text-sm underline-offset-4 hover:underline">
              All obligations
            </Link>
          </div>
          <ul className="space-y-2">
            {myObligations.slice(0, 5).map((o) => (
              <li key={o.id}>
                <Link
                  href={o.contract?.company ? `/partners/${o.contract.company.id}?obligation=${o.id}` : "/partners/obligations"}
                  className="flex items-baseline justify-between gap-3 text-sm hover:underline"
                >
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{o.title}</span>
                    {o.contract?.company ? <span className="text-muted-foreground"> · {o.contract.company.name}</span> : null}
                  </span>
                  {o.due_on ? (
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{formatDate(o.due_on)}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {openChecklists.length ? (
        <section aria-labelledby="my-onboarding-h" className="space-y-3 rounded-lg border p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="my-onboarding-h" className="text-lg font-semibold">
              My Onboarding
            </h2>
            <Link href="/onboarding" className="text-sm underline-offset-4 hover:underline">
              Open checklist
            </Link>
          </div>
          <ul className="space-y-3">
            {openChecklists.map((c) => {
              const p = checklistProgress(c.items);
              return (
                <li key={c.id} className="space-y-1">
                  <p className="flex justify-between gap-2 text-sm">
                    <span className="font-medium">{c.title}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {p.done}/{p.total}
                    </span>
                  </p>
                  <ProgressBar value={p.percent} label={`${c.title} progress`} />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="my-tasks-h" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="my-tasks-h" className="text-lg font-semibold">
            My Tasks{" "}
            <span className="text-sm font-normal text-muted-foreground tabular-nums">({myTasks.length} open)</span>
          </h2>
          <Link href="/tasks?mine=1" className="text-sm underline-offset-4 hover:underline">
            View all
          </Link>
        </div>
        <TaskList tasks={myTasks.slice(0, 6)} today={todayIso()} empty="Nothing assigned to you right now." />
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>My Positions</CardTitle>
          </CardHeader>
          <CardContent>
            {current.length ? (
              <ul className="space-y-1 text-sm">
                {current.map((a) => (
                  <li key={a.id}>
                    <span className="font-medium">{a.position.title}</span>
                    <span className="text-muted-foreground"> · {a.unit.name}</span>
                    {a.kind === "secondary" ? (
                      <span className="text-muted-foreground"> (helping)</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">None yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Team</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>
              <Link href="/org" className="underline underline-offset-4">
                Org Tree
              </Link>
            </p>
            <p>
              <Link href="/org/open" className="underline underline-offset-4">
                Open Positions
              </Link>{" "}
              <span className="text-muted-foreground tabular-nums">({openCount})</span>
            </p>
            <p>
              <Link href="/people" className="underline underline-offset-4">
                People Directory
              </Link>
            </p>
            <p>
              <Link href="/onboarding" className="underline underline-offset-4">
                Onboarding
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
