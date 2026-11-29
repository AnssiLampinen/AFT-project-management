import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { GettingStarted } from "@/components/getting-started";
import { fetchIntroState, introSteps, showIntro } from "@/lib/portal-intro";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { can, getMember } from "@/lib/auth/session";
import { PartList } from "@/components/parts/part-bits";
import { parsePartFilter } from "@/lib/parts/meta";
import { fetchParts, isPartnerOwner } from "@/lib/parts/queries";
import { fetchUnitOptions } from "@/lib/tasks/queries";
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
  const handlesParts = can(member, "manage_parts") || (await isPartnerOwner(supabase, member.person.id));
  const [mine, myTasks, checklists, myObligations, waitingParts] = await Promise.all([
    fetchPersonAssignments(supabase, member.person.id),
    fetchTasks(supabase, { ...parseTaskFilter({}), mine: true }, member.person.id, []),
    fetchChecklists(supabase, member.person.id),
    fetchObligations(supabase, { responsibleId: member.person.id, openOnly: true }),
    handlesParts
      ? fetchUnitOptions(supabase).then(({ units }) =>
          fetchParts(supabase, parsePartFilter({}, "waiting"), member.person.id, units),
        )
      : [],
  ]);
  const openChecklists = checklists.filter((c) => !c.completed_at);
  const intro = await fetchIntroState(supabase, member.person);
  const current = [...mine.primary, ...mine.secondary];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">
          Hi, {personName(member.person).split(" ")[0]}
        </h1>
        {current.length ? (
          <p className="text-sm text-muted-foreground">
            {current.map((a) => `${a.position.title} · ${a.unit.name}${a.kind === "secondary" ? " (helping)" : ""}`).join(", ")}
          </p>
        ) : null}
      </div>

      {mine.primary.length === 0 ? (
        <Alert>
          <AlertTitle>No Team Position Yet</AlertTitle>
          <AlertDescription>
            You don&apos;t have a primary position. Ask your team lead or a board member to assign you.
          </AlertDescription>
        </Alert>
      ) : null}

      {showIntro(intro) ? <GettingStarted steps={introSteps(intro)} /> : null}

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
        <Link
          href="/onboarding"
          aria-labelledby="my-onboarding-h"
          className="block space-y-3 rounded-lg border p-4 transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="my-onboarding-h" className="text-lg font-semibold">
              My Onboarding
            </h2>
            <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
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
        </Link>
      ) : null}

      {waitingParts.length ? (
        <section aria-labelledby="my-parts-h" className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="my-parts-h" className="text-lg font-semibold">
              Parts Waiting for You{" "}
              <span className="text-sm font-normal text-muted-foreground tabular-nums">({waitingParts.length})</span>
            </h2>
            <Link href="/parts?scope=waiting" className="text-sm underline-offset-4 hover:underline">
              View all
            </Link>
          </div>
          <PartList parts={waitingParts.slice(0, 5)} today={todayIso()} />
        </section>
      ) : null}

      <section aria-labelledby="my-tasks-h" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="my-tasks-h" className="text-lg font-semibold">
            My Tasks{" "}
            <span className="text-sm font-normal text-muted-foreground tabular-nums">({myTasks.length} open)</span>
          </h2>
          <Link href="/tasks" className="text-sm underline-offset-4 hover:underline">
            View all
          </Link>
        </div>
        <TaskList tasks={myTasks.slice(0, 6)} today={todayIso()} empty="Nothing assigned to you right now." />
      </section>
    </div>
  );
}
