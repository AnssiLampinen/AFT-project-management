import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getMember } from "@/lib/auth/session";
import { flattenPositions } from "@/lib/org/tree";
import { fetchOrg } from "@/lib/org/queries";
import { fetchPersonAssignments } from "@/lib/people-queries";
import { personName } from "@/lib/people";
import { createClient } from "@/lib/supabase/server";
import { TaskList } from "@/components/tasks/task-list";
import { todayIso } from "@/lib/dates";
import { parseTaskFilter } from "@/lib/tasks/meta";
import { fetchTasks } from "@/lib/tasks/queries";

export default async function DashboardPage() {
  const member = await getMember();
  const supabase = await createClient();
  const [mine, org, myTasks] = await Promise.all([
    fetchPersonAssignments(supabase, member.person.id),
    fetchOrg(supabase),
    fetchTasks(supabase, { ...parseTaskFilter({}), mine: true }, member.person.id, []),
  ]);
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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
