import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { ItemFields } from "@/components/inventory/item-fields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getMember } from "@/lib/auth/session";
import { fetchCategories } from "@/lib/inventory/queries";
import { check } from "@/lib/org/queries";
import { uuid } from "@/lib/schemas";
import { fetchUnitOptions } from "@/lib/tasks/queries";
import { createClient } from "@/lib/supabase/server";
import { createItem } from "../actions";

export const metadata: Metadata = { title: "Add Item" };

/** Opened from /inventory, or from a received part request (?part=) to prefill it. */
export default async function NewItemPage({ searchParams }: PageProps<"/inventory/new">) {
  const params = await searchParams;
  const partId = typeof params.part === "string" && uuid.safeParse(params.part).success ? params.part : null;

  const supabase = await createClient();
  const [, { options: units }, categories, part] = await Promise.all([
    getMember(),
    fetchUnitOptions(supabase),
    fetchCategories(supabase),
    partId
      ? supabase
          .from("part_requests")
          .select("id, name, description, quantity, unit_id, links:part_links(url)")
          .eq("id", partId)
          .maybeSingle()
          .then(check)
      : null,
  ]);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-1">
        {part ? (
          <p className="text-sm text-muted-foreground">
            From part request{" "}
            <Link href={`/parts/${part.id}`} className="underline-offset-4 hover:underline">
              {part.name}
            </Link>
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight">Add Item</h1>
      </div>
      <ActionForm action={createItem} className="space-y-4">
        {part ? <input type="hidden" name="part_request_id" value={part.id} /> : null}
        <ItemFields
          units={units}
          categories={categories}
          values={
            part
              ? {
                  name: part.name,
                  description: part.description,
                  unit_id: part.unit_id,
                  link_url: part.links[0]?.url ?? null,
                }
              : {}
          }
        />
        <div className="space-y-1.5">
          <Label htmlFor="initial_quantity">How many do we have now?</Label>
          <Input
            id="initial_quantity"
            name="initial_quantity"
            inputMode="decimal"
            defaultValue={part ? part.quantity : ""}
            placeholder="0"
            autoComplete="off"
            className="sm:max-w-40"
          />
          <p className="text-xs text-muted-foreground">Recorded as the first stock movement.</p>
        </div>
        <SubmitButton size="lg" pendingText="Adding…">
          Add Item
        </SubmitButton>
      </ActionForm>
    </div>
  );
}
