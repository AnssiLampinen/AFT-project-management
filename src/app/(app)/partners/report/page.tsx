import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { getMember } from "@/lib/auth/session";
import { todayIso } from "@/lib/dates";
import { check } from "@/lib/org/queries";
import { formatEur } from "@/lib/parts/meta";
import { TIER_LABEL, buildReport, seasonLabel, seasonOf, seasonRange } from "@/lib/partners/meta";
import { partnerAccess } from "@/lib/partners/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Partner Report" };

/**
 * Season value per partner and tier. Contract values come from RLS-protected contracts, so
 * owners who aren't board or partnership managers only see their own companies.
 */
export default async function PartnerReportPage({ searchParams }: PageProps<"/partners/report">) {
  const member = await getMember();
  const supabase = await createClient();
  const access = await partnerAccess(supabase, member);
  if (!access.private) notFound();

  const current = seasonOf(todayIso());
  const sp = await searchParams;
  const asked = typeof sp.season === "string" ? Number(sp.season) : NaN;
  const season = Number.isInteger(asked) && asked >= 2000 && asked <= 2100 ? asked : current;
  const { from, to } = seasonRange(season);

  const [contracts, parts, seasonRows] = await Promise.all([
    supabase
      .from("contracts")
      .select("tier, status, cash_value_eur, in_kind_value_eur, company:companies(id, name)")
      .eq("season_start_year", season)
      .then(check),
    // Part requests created during the season that came from a company.
    supabase
      .from("part_requests")
      .select("actual_value_eur, company:companies(id, name)")
      .not("company_id", "is", null)
      .not("actual_value_eur", "is", null)
      .gte("created_at", `${from}T00:00:00Z`)
      .lte("created_at", `${to}T23:59:59Z`)
      .limit(5000)
      .then(check),
    supabase.from("contracts").select("season_start_year").then(check),
  ]);
  // Only companies the member can see the private side of count towards the report.
  const visible = parts.filter((p) => p.company && access.canSee(p.company.id));
  const report = buildReport(contracts, visible);
  const seasons = [...new Set([current, current + 1, ...seasonRows.map((r) => r.season_start_year)])].sort((a, b) => b - a);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="space-y-1">
        <Link href="/partners" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Partners
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Partner Report {seasonLabel(season)}</h1>
        <p className="text-sm text-muted-foreground">
          Signed contract values (cash and in kind) and the value of parts received through partners, per partner and tier.
          {access.seeAll ? null : " Only the companies you own are included."}
        </p>
      </div>

      <form className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="season">Season</Label>
          <NativeSelect id="season" name="season" defaultValue={season} className="w-36">
            {seasons.map((s) => (
              <option key={s} value={s}>
                {seasonLabel(s)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit" variant="outline">
          Show
        </Button>
      </form>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Total", report.totals.total],
          ["Cash", report.totals.cash],
          ["In kind", report.totals.inKind],
          ["Parts", report.totals.parts],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{formatEur(value as number)}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground tabular-nums">
        {report.partners} {report.partners === 1 ? "partner" : "partners"} with a signed contract
        {report.pending > 0 ? ` · ${formatEur(report.pending)} more in draft or sent contracts` : ""}
      </p>

      {report.groups.length ? (
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[34rem] text-sm">
            <caption className="sr-only">Value per partner for {seasonLabel(season)}</caption>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-medium">
                  Partner
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Cash
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  In kind
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Parts
                </th>
                <th scope="col" className="py-2 pl-3 text-right font-medium">
                  Total
                </th>
              </tr>
            </thead>
            {report.groups.map((g) => (
              <tbody key={g.tier ?? "none"} className="border-b">
                <tr className="bg-muted/50">
                  <th scope="rowgroup" className="py-2 pr-3 text-left font-semibold">
                    {g.tier ? TIER_LABEL[g.tier] : "Parts only (no signed contract)"}
                  </th>
                  <td className="px-3 py-2 text-right font-medium tabular-nums">{formatEur(g.cash)}</td>
                  <td className="px-3 py-2 text-right font-medium tabular-nums">{formatEur(g.inKind)}</td>
                  <td className="px-3 py-2 text-right font-medium tabular-nums">{formatEur(g.parts)}</td>
                  <td className="py-2 pl-3 text-right font-semibold tabular-nums">{formatEur(g.total)}</td>
                </tr>
                {g.rows.map((r) => (
                  <tr key={r.id} className="border-t">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">
                      <Link href={`/partners/${r.id}`} className="underline-offset-4 hover:underline">
                        {r.name}
                      </Link>
                    </th>
                    <td className="px-3 py-2 text-right tabular-nums">{formatEur(r.cash)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatEur(r.inKind)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatEur(r.parts)}</td>
                    <td className="py-2 pl-3 text-right tabular-nums">{formatEur(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            ))}
            <tfoot>
              <tr className="font-semibold">
                <th scope="row" className="py-2 pr-3 text-left">
                  Total
                </th>
                <td className="px-3 py-2 text-right tabular-nums">{formatEur(report.totals.cash)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatEur(report.totals.inKind)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatEur(report.totals.parts)}</td>
                <td className="py-2 pl-3 text-right tabular-nums">{formatEur(report.totals.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No signed contracts or partner parts for {seasonLabel(season)}.
        </p>
      )}
    </div>
  );
}
