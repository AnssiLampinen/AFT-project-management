import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getMember } from "@/lib/auth/session";
import { flattenPositions } from "@/lib/org/tree";
import { fetchOrg } from "@/lib/org/queries";
import { fetchPersonAssignments } from "@/lib/people-queries";
import { personName } from "@/lib/people";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const member = await getMember();
  const supabase = await createClient();
  const [mine, org] = await Promise.all([
    fetchPersonAssignments(supabase, member.person.id),
    fetchOrg(supabase),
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
