import type { Metadata } from "next";
import Link from "next/link";
import { PositionRow } from "@/components/org/position-row";
import { getMember } from "@/lib/auth/session";
import { fetchOrg } from "@/lib/org/queries";
import { flattenPositions } from "@/lib/org/tree";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Open positions" };

export default async function OpenPositionsPage() {
  const supabase = await createClient();
  const [, { tree }] = await Promise.all([getMember(), fetchOrg(supabase)]);
  const open = flattenPositions(tree).filter((p) => p.isOpen);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm">
          <Link href="/org" className="text-muted-foreground hover:text-foreground">
            ← Org
          </Link>
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">Open Positions</h1>
        <p className="text-sm text-muted-foreground">
          Positions with nobody in them. Interested? Talk to the unit lead.
        </p>
      </div>

      {open.length === 0 ? (
        <p className="text-muted-foreground">Every position is filled.</p>
      ) : (
        <ul className="space-y-2">
          {open.map((p) => (
            <li key={p.position.id} className="list-none">
              <ul>
                <PositionRow node={p} unitLabel={p.unitPath.map((u) => u.name).join(" › ")} />
              </ul>
              {p.position.description ? (
                <p className="mt-1 px-3 text-sm text-muted-foreground">{p.position.description}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
