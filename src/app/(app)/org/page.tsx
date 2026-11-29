import type { Metadata } from "next";
import { SECTIONS, SectionHeader } from "@/components/section-header";
import Link from "next/link";
import { PositionRow } from "@/components/org/position-row";
import { OrgChart } from "@/components/org/org-chart";
import { OrgTree } from "@/components/org/org-tree";
import { PanZoom } from "@/components/org/pan-zoom";
import { buildTreeView, holds } from "@/lib/org/tree-view";
import { getMember } from "@/lib/auth/session";
import { fetchOrg } from "@/lib/org/queries";
import { buildChart, parseOpenParam } from "@/lib/org/chart";
import { flattenPositions, flattenUnits } from "@/lib/org/tree";
import { fetchMyUnits } from "@/lib/people-queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Org" };

export default async function OrgPage({ searchParams }: PageProps<"/org">) {
  const { view, open } = await searchParams;
  const listView = view === "list";
  const treeView = view === "tree";
  const supabase = await createClient();
  // Member check and data load run in parallel; RLS protects the data either way.
  const member = await getMember();
  const [{ tree }, mine] = await Promise.all([fetchOrg(supabase), fetchMyUnits(supabase, member.person.id)]);
  // Without ?open=, the chart opens down to the member's own unit.
  const myChain =
    flattenUnits(tree)
      .find((u) => u.unit.id === mine.unitId)
      ?.path.filter((u) => u.kind !== "board")
      .map((u) => u.slug) ?? [];
  const openSlugs = open === undefined ? myChain : parseOpenParam(open);
  const flat = flattenPositions(tree);

  return (
    <div className="space-y-6">
      <SectionHeader title="Team" tabs={SECTIONS.team} active="org" action={<ViewToggle view={listView ? "list" : treeView ? "tree" : "chart"} />} />

      {tree.length === 0 ? (
        <p className="text-muted-foreground">No units yet.</p>
      ) : treeView ? (
        // Full width so the whole structure has room.
        <div className="mx-[calc(50%-50vw)] px-2 sm:px-4">
          <PanZoom label="Org tree" hasMe={flat.some((p) => holds(p, member.person.id))}>
            <OrgTree boxes={buildTreeView(tree)} me={member.person.id} />
          </PanZoom>
        </div>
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
          <OrgChart rows={buildChart(tree, openSlugs)} />
        </div>
      )}
    </div>
  );
}

function ViewToggle({ view }: { view: "chart" | "tree" | "list" }) {
  const item = (active: boolean) =>
    cn(
      "rounded-md px-3 py-1.5 text-sm font-medium",
      active ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
    );
  const views = [
    { key: "chart", label: "Chart", href: "/org" },
    { key: "tree", label: "Tree", href: "/org?view=tree" },
    { key: "list", label: "List", href: "/org?view=list" },
  ] as const;
  return (
    <nav aria-label="View" className="inline-flex rounded-lg bg-muted p-1">
      {views.map((v) => (
        <Link key={v.key} href={v.href} aria-current={view === v.key ? "page" : undefined} className={item(view === v.key)}>
          {v.label}
        </Link>
      ))}
    </nav>
  );
}
