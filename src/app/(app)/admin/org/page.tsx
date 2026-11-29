import type { Metadata } from "next";
import Link from "next/link";
import { OrgChart } from "@/components/org/org-chart";
import { OrgTree } from "@/components/org/org-tree";
import { PanZoom } from "@/components/org/pan-zoom";
import { buildTreeView, holds } from "@/lib/org/tree-view";
import { cn } from "@/lib/utils";
import { requirePermission } from "@/lib/auth/session";
import { buildChart, parseOpenParam } from "@/lib/org/chart";
import { fetchOrg } from "@/lib/org/queries";
import { flattenPositions, flattenUnits } from "@/lib/org/tree";
import { fetchMyUnits } from "@/lib/people-queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin · Org Chart" };

/** The org chart (or the whole tree) with + controls to add positions and assign people. */
export default async function AdminOrgPage({ searchParams }: PageProps<"/admin/org">) {
  const member = await requirePermission("manage_org");
  const { open, view } = await searchParams;
  const treeView = view === "tree";
  const supabase = await createClient();
  const [{ tree }, mine] = await Promise.all([fetchOrg(supabase), fetchMyUnits(supabase, member.person.id)]);
  // Without ?open=, the chart opens down to the member's own unit.
  const myChain =
    flattenUnits(tree)
      .find((u) => u.unit.id === mine.unitId)
      ?.path.filter((u) => u.kind !== "board")
      .map((u) => u.slug) ?? [];
  const openSlugs = open === undefined ? myChain : parseOpenParam(open);
  const manage = { boardUnitId: tree.find((n) => n.unit.kind === "board")?.unit.id ?? null };

  const me = member.person.id;

  return tree.length === 0 ? (
    <p className="text-muted-foreground">No units yet. Add them under Units &amp; Positions.</p>
  ) : (
    <div className="space-y-4">
      <ViewToggle tree={treeView} />
      {/* Full width so wide levels fit. */}
      <div className="mx-[calc(50%-50vw)] px-2 sm:px-4">
        {treeView ? (
          <PanZoom label="Org tree" hasMe={flattenPositions(tree).some((p) => holds(p, me))}>
            <OrgTree nodes={buildTreeView(tree)} me={me} assignBase="/admin/org/assign?view=tree" />
          </PanZoom>
        ) : (
          <OrgChart rows={buildChart(tree, openSlugs)} manage={manage} base="/admin/org" />
        )}
      </div>
    </div>
  );
}

function ViewToggle({ tree }: { tree: boolean }) {
  const item = (active: boolean) =>
    cn("rounded-md px-3 py-1.5 text-sm font-medium", active ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground");
  return (
    <nav aria-label="View" className="inline-flex rounded-lg bg-muted p-1">
      <Link href="/admin/org" aria-current={!tree ? "page" : undefined} className={item(!tree)}>
        Chart
      </Link>
      <Link href="/admin/org?view=tree" aria-current={tree ? "page" : undefined} className={item(tree)}>
        Tree
      </Link>
    </nav>
  );
}
