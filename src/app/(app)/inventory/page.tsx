import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Plus } from "lucide-react";
import { NativeSelect } from "@/components/native-select";
import { SECTIONS, SectionHeader } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FilterForm, FilterPanel } from "@/components/filter-form";
import { getMember } from "@/lib/auth/session";
import { inventoryFilterQuery, isLow, parseInventoryFilter } from "@/lib/inventory/meta";
import { fetchCategories, fetchItems } from "@/lib/inventory/queries";
import { formatQuantity } from "@/lib/parts/meta";
import { fetchUnitOptions } from "@/lib/tasks/queries";
import { fetchMyTeamId } from "@/lib/people-queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Inventory" };

export default async function InventoryPage({ searchParams }: PageProps<"/inventory">) {
  const params = await searchParams;
  const supabase = await createClient();
  const member = await getMember();
  const [{ units, options: unitOptions }, categories, myTeam] = await Promise.all([
    fetchUnitOptions(supabase),
    fetchCategories(supabase),
    fetchMyTeamId(supabase, member.person.id),
  ]);
  // Start on the member's own team; ?unit=all shows every team.
  const filter = parseInventoryFilter(params.unit === undefined && myTeam ? { ...params, unit: myTeam } : params);
  const items = await fetchItems(supabase, filter, units);
  const filtered = filter.unit !== myTeam || !!(filter.category || filter.q);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Inventory"
        tabs={SECTIONS.inventory}
        active="inventory"
        action={
          <Button asChild size="lg">
            <Link href="/inventory/new">
              <Plus aria-hidden="true" />
              Add Item
            </Link>
          </Button>
        }
      />

      <nav aria-label="Stock level" className="flex gap-1 rounded-lg bg-muted p-1 sm:w-fit">
        {[
          { label: "All Items", low: false },
          { label: "Low Stock", low: true },
        ].map((t) => (
          <Link
            key={t.label}
            href={`/inventory${inventoryFilterQuery(filter, { low: t.low })}`}
            aria-current={filter.low === t.low ? "page" : undefined}
            className={cn(
              "flex-1 rounded-md px-4 py-1.5 text-center text-sm font-medium text-muted-foreground sm:flex-none",
              filter.low === t.low && "bg-background text-foreground shadow-xs",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <FilterPanel active={filtered} count={`${items.length} ${items.length === 1 ? "item" : "items"}`}>
        <FilterForm className="grid gap-3 border-t p-3 sm:grid-cols-2 lg:grid-cols-4">
          {filter.low ? <input type="hidden" name="low" value="1" /> : null}
          <div className="space-y-1.5">
            <Label htmlFor="q">Search</Label>
            <Input id="q" name="q" type="search" defaultValue={filter.q} placeholder="Name, location…" autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="category">Category</Label>
            <NativeSelect id="category" name="category" defaultValue={filter.category ?? ""}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="unit">Team</Label>
            <NativeSelect id="unit" name="unit" defaultValue={filter.unit ?? "all"}>
              <option value="all">All teams</option>
              {unitOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex items-end gap-2">
            {filtered ? (
              <Button asChild variant="ghost" size="lg">
                <Link href={filter.low ? "/inventory?low=1" : "/inventory"}>Clear</Link>
              </Button>
            ) : null}
          </div>
        </FilterForm>
      </FilterPanel>
      {items.length ? (
        <ul className="divide-y rounded-lg border">
          {items.map((item) => {
            const low = isLow(item);
            return (
              <li key={item.id} className="[contain-intrinsic-size:auto_4rem] [content-visibility:auto]">
                <Link href={`/inventory/${item.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-muted/50">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-medium break-words">{item.name}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {item.category ? <span>{item.category}</span> : null}
                      {item.location ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin aria-hidden="true" className="size-3.5" />
                          {item.location}
                        </span>
                      ) : null}
                      {item.unit ? <span>{item.unit.name}</span> : null}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn("font-semibold tabular-nums", low && "text-destructive")}>
                      {formatQuantity(item.quantity)} <span className="text-xs font-normal">{item.uom}</span>
                    </p>
                    {low ? <p className="text-xs font-medium text-destructive">Low stock</p> : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          {filter.low ? "Nothing is running low." : filtered ? "No items match. Try other filters." : "No items yet."}
        </p>
      )}
    </div>
  );
}
