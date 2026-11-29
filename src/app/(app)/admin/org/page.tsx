import type { Metadata } from "next";
import { OrgChart } from "@/components/org/org-chart";
import { requirePermission } from "@/lib/auth/session";
import { buildChart, parseOpenParam } from "@/lib/org/chart";
import { fetchOrg } from "@/lib/org/queries";
import { flattenUnits } from "@/lib/org/tree";
import { fetchMyUnits } from "@/lib/people-queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin · Org Chart" };

/** The org chart with a + on each row and on vacant cards, to add positions and assign people. */
export default async function AdminOrgPage({ searchParams }: PageProps<"/admin/org">) {
  const member = await requirePermission("manage_org");
  const { open } = await searchParams;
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

  return tree.length === 0 ? (
    <p className="text-muted-foreground">No units yet. Add them under Units &amp; Positions.</p>
  ) : (
    // Break out of the page's max width so wide levels fit without scrolling.
    <div className="mx-[calc(50%-50vw)] px-2 sm:px-4">
      <OrgChart rows={buildChart(tree, openSlugs)} manage={manage} base="/admin/org" />
    </div>
  );
}
