import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Plus } from "lucide-react";
import { NativeSelect } from "@/components/native-select";
import { PartsTabs } from "@/components/parts/parts-tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getMember } from "@/lib/auth/session";
import { inventoryFilterQuery, isLow, parseInventoryFilter } from "@/lib/inventory/meta";
import { fetchCategories, fetchItems } from "@/lib/inventory/queries";
import { formatQuantity } from "@/lib/parts/meta";
import { fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Inventory" };

export default async function InventoryPage({ searchParams }: PageProps<"/inventory">) {
  const filter = parseInventoryFilter(await searchParams);
  const supabase = await createClient();
  const [, { units, options: unitOptions }, categories] = await Promise.all([
    getMember(),
    fetchUnitOptions(supabase),
    fetchCategories(supabase),
  ]);
  const items = await fetchItems(supabase, filter, units);
  const filtered = !!(filter.unit || filter.category || filter.q);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Parts</h1>
          <p className="text-sm text-muted-foreground">Stock the team owns: parts, tools and materials.</p>
        </div>
        <Button asChild size="lg">
          <Link href="/inventory/new">
            <Plus aria-hidden="true" />
            Add Item
          </Link>
        </Button>
      </div>
      <PartsTabs active="inventory" />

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

      <details className="group rounded-lg border" open={filtered || undefined}>
        <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium select-none [&::-webkit-details-marker]:hidden">
          Filters{filtered ? " (active)" : ""}
          <span aria-hidden="true" className="ml-1 inline-block transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <form role="search" className="grid gap-3 border-t p-3 sm:grid-cols-2 lg:grid-cols-4">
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
            <NativeSelect id="unit" name="unit" defaultValue={filter.unit ?? ""}>
              <option value="">All teams</option>
              {unitOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" size="lg">
              Apply
            </Button>
            {filtered ? (
              <Button asChild variant="ghost" size="lg">
                <Link href={filter.low ? "/inventory?low=1" : "/inventory"}>Clear</Link>
              </Button>
            ) : null}
          </div>
        </form>
      </details>

      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {items.length} {items.length === 1 ? "item" : "items"}
      </p>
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
