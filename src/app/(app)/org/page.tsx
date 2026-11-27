import type { Metadata } from "next";
import Link from "next/link";
import { PositionRow } from "@/components/org/position-row";
import { OrgChart } from "@/components/org/org-chart";
import { can, getMember } from "@/lib/auth/session";
import { fetchOrg } from "@/lib/org/queries";
import { buildChart, parseOpenParam } from "@/lib/org/chart";
import { flattenPositions } from "@/lib/org/tree";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Org" };

export default async function OrgPage({ searchParams }: PageProps<"/org">) {
  const { view, open } = await searchParams;
  const listView = view === "list";
  const supabase = await createClient();
  // Member check and data load run in parallel; RLS protects the data either way.
  const [member, { tree }] = await Promise.all([getMember(), fetchOrg(supabase)]);
  const manage = can(member, "manage_org")
    ? { boardUnitId: tree.find((n) => n.unit.kind === "board")?.unit.id ?? null }
    : null;
  const flat = flattenPositions(tree);
  const openCount = flat.filter((p) => p.isOpen).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Org</h1>
          <p className="text-sm text-muted-foreground">
            <Link href="/org/open" className="text-primary underline-offset-4 hover:underline">
              {openCount} open position{openCount === 1 ? "" : "s"}
            </Link>
          </p>
        </div>
        <ViewToggle listView={listView} />
      </div>

      {tree.length === 0 ? (
        <p className="text-muted-foreground">No units yet.</p>
      ) : listView ? (
        <ul className="space-y-2">
          {flat.map((p) => (
            <PositionRow
              key={p.position.id}
              node={p}
              unitLabel={p.unitPath.map((u) => u.name).join(" › ")}
            />
          ))}
        </ul>
      ) : (
        // Break out of the page's max width so wide levels fit without scrolling.
        <div className="mx-[calc(50%-50vw)] px-2 sm:px-4">
          <OrgChart rows={buildChart(tree, parseOpenParam(open))} manage={manage} />
        </div>
      )}
    </div>
  );
}

function ViewToggle({ listView }: { listView: boolean }) {
  const item = (active: boolean) =>
    cn(
      "rounded-md px-3 py-1.5 text-sm font-medium",
      active ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
    );
  return (
    <nav aria-label="View" className="inline-flex rounded-lg bg-muted p-1">
      <Link href="/org" aria-current={!listView ? "page" : undefined} className={item(!listView)}>
        Chart
      </Link>
      <Link href="/org?view=list" aria-current={listView ? "page" : undefined} className={item(listView)}>
        List
      </Link>
    </nav>
  );
}
