import type { Metadata } from "next";
import { SECTIONS, SectionHeader } from "@/components/section-header";
import Link from "next/link";
import { PersonAvatar } from "@/components/person-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { FilterForm } from "@/components/filter-form";
import { getMember } from "@/lib/auth/session";
import { check, fetchOrg } from "@/lib/org/queries";
import { flattenPositions, flattenUnits } from "@/lib/org/tree";
import { filterDirectory } from "@/lib/people-filter";
import { personName } from "@/lib/people";
import { fetchMyTeamId } from "@/lib/people-queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "People" };

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default async function PeoplePage({ searchParams }: PageProps<"/people">) {
  const params = await searchParams;
  const q = str(params.q) ?? "";
  const positionId = str(params.position) ?? "";

  const supabase = await createClient();
  const member = await getMember();
  const [org, people, myTeam] = await Promise.all([
    fetchOrg(supabase),
    supabase
      .from("people")
      .select("id, full_name, display_name, email, avatar_url")
      .is("removed_at", null)
      .order("full_name")
      .then(check),
    fetchMyTeamId(supabase, member.person.id),
  ]);
  // Start on the member's own team; ?unit=all (or picking a position) shows everyone.
  const unitParam = str(params.unit);
  const unitId = unitParam === undefined ? (positionId ? "" : (myTeam ?? "")) : unitParam === "all" ? "" : unitParam;

  const flat = flattenPositions(org.tree);
  const positionUnit = new Map(org.positions.map((p) => [p.id, p.unit_id]));
  const results = filterDirectory(people, org.holders, positionUnit, org.units, {
    q,
    unitId: unitId || undefined,
    positionId: positionId || undefined,
  });

  const positionsByPerson = new Map<string, string[]>();
  const titleById = new Map(flat.map((p) => [p.position.id, `${p.position.title}, ${p.unit.name}`]));
  for (const h of org.holders) {
    if (h.kind !== "primary") continue;
    const list = positionsByPerson.get(h.person.id) ?? [];
    list.push(titleById.get(h.positionId) ?? "");
    positionsByPerson.set(h.person.id, list);
  }

  const unitOptions = flattenUnits(org.tree).map(({ unit, path }) => ({
    id: unit.id,
    label: path.map((u) => u.name).join(" › "),
  }));

  const filtered = Boolean(q || positionId || unitId !== (myTeam ?? ""));

  return (
    <div className="space-y-6">
      <SectionHeader title="Team" tabs={SECTIONS.team} active="people" />

      <FilterForm className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="q">Search</Label>
          <Input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Name or email…"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="unit">Unit</Label>
          <NativeSelect id="unit" name="unit" defaultValue={unitId || "all"}>
            <option value="all">All units</option>
            {unitOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="position">Position</Label>
          <NativeSelect id="position" name="position" defaultValue={positionId}>
            <option value="">All positions</option>
            {flat.map((p) => (
              <option key={p.position.id} value={p.position.id}>
                {p.position.title} ({p.unit.name})
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex gap-2">
          {filtered ? (
            <Button asChild variant="ghost" size="lg">
              <Link href="/people">Clear</Link>
            </Button>
          ) : null}
        </div>
      </FilterForm>

      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {results.length} {results.length === 1 ? "person" : "people"}
      </p>

      {results.length ? (
        <ul className="divide-y rounded-lg border">
          {results.map((p) => (
            <li key={p.id} className="[contain-intrinsic-size:auto_4rem] [content-visibility:auto]">
              <Link
                href={`/people/${p.id}`}
                className="flex items-center gap-3 px-3 py-3 hover:bg-muted/50"
              >
                <PersonAvatar person={p} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{personName(p)}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {positionsByPerson.get(p.id)?.join(" · ") || p.email}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">Nobody matches. Try another search.</p>
      )}
    </div>
  );
}
