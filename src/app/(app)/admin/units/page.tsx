import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NativeSelect } from "@/components/native-select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { can, getMember } from "@/lib/auth/session";
import { Constants } from "@/lib/database.types";
import { check, fetchOrg } from "@/lib/org/queries";
import { flattenUnits, type Position, type Unit } from "@/lib/org/tree";
import { descendantUnitIds } from "@/lib/people-filter";
import { personName } from "@/lib/people";
import { createClient } from "@/lib/supabase/server";
import {
  addPartnerOwner,
  createPosition,
  createUnit,
  deletePosition,
  deleteUnit,
  removePartnerOwner,
  updatePosition,
  updateUnit,
} from "../actions";

export const metadata: Metadata = { title: "Admin · Units" };

type UnitOption = { id: string; label: string };

export default async function AdminUnitsPage() {
  const member = await getMember();
  if (!can(member, "manage_org")) notFound();

  const supabase = await createClient();
  const [org, owners, people] = await Promise.all([
    fetchOrg(supabase),
    supabase
      .from("unit_partner_owners")
      .select("id, unit_id, person:people!unit_partner_owners_person_id_fkey(id, full_name, display_name)")
      .then(check),
    supabase.from("people").select("id, full_name, display_name").is("removed_at", null).order("full_name").then(check),
  ]);

  const units = flattenUnits(org.tree);
  const unitOptions: UnitOption[] = units.map(({ unit, path }) => ({
    id: unit.id,
    label: path.map((u) => u.name).join(" › "),
  }));
  const positionsByUnit = new Map<string, Position[]>();
  for (const node of units) {
    positionsByUnit.set(
      node.unit.id,
      org.positions.filter((p) => p.unit_id === node.unit.id).sort((a, b) => a.sort_order - b.sort_order),
    );
  }
  const holderCount = new Map<string, number>();
  for (const h of org.holders) holderCount.set(h.positionId, (holderCount.get(h.positionId) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>New Unit</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={createUnit} className="space-y-3" resetOnSuccess>
            <UnitFields idPrefix="new-unit" parentOptions={unitOptions} />
            <SubmitButton size="lg">Create Unit</SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>

      {units.length === 0 ? <p className="text-muted-foreground">No units yet.</p> : null}

      <ul className="space-y-4">
        {units.map(({ unit, path, depth }) => {
          const excluded = descendantUnitIds(org.units, unit.id);
          const unitPositions = positionsByUnit.get(unit.id) ?? [];
          const unitOwners = owners.filter((o) => o.unit_id === unit.id && o.person);
          return (
            <li key={unit.id} style={{ marginLeft: `${Math.min(depth, 3) * 0.75}rem` }}>
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    {unit.color ? (
                      <span aria-hidden="true" className="size-3 rounded-full" style={{ backgroundColor: unit.color }} />
                    ) : null}
                    <span>{path.map((u) => u.name).join(" › ")}</span>
                    <Badge variant="secondary">{unit.kind}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <details>
                    <summary className="cursor-pointer text-sm font-medium">Edit Unit</summary>
                    <ActionForm action={updateUnit.bind(null, unit.id)} className="mt-3 space-y-3">
                      <UnitFields
                        idPrefix={unit.id}
                        unit={unit}
                        parentOptions={unitOptions.filter((o) => !excluded.has(o.id))}
                      />
                      <SubmitButton>Save Unit</SubmitButton>
                    </ActionForm>
                    <ActionForm
                      action={deleteUnit.bind(null, unit.id)}
                      confirm={`Delete unit ${unit.name}?`}
                      className="mt-3"
                    >
                      <SubmitButton variant="destructive" pendingText="Deleting…">
                        Delete Unit
                      </SubmitButton>
                    </ActionForm>
                  </details>

                  <section className="space-y-2">
                    <h3 className="text-sm font-medium">Positions</h3>
                    {unitPositions.length ? (
                      <ul className="space-y-2">
                        {unitPositions.map((p) => (
                          <li key={p.id} className="rounded-lg border p-3">
                            <details>
                              <summary className="cursor-pointer text-sm">
                                <span className="font-medium">{p.title}</span>
                                {p.is_default ? <span className="text-muted-foreground"> · default</span> : null}
                                {p.is_lead ? <span className="text-muted-foreground"> · lead</span> : null}
                                {p.leads_unit_id ? (
                                  <span className="text-muted-foreground">
                                    {" · leads "}
                                    {unitOptions.find((o) => o.id === p.leads_unit_id)?.label ?? "?"}
                                  </span>
                                ) : null}
                                <span className="text-muted-foreground tabular-nums">
                                  {" · "}
                                  {holderCount.get(p.id) ?? 0}
                                  {p.max_holders ? `/${p.max_holders}` : ""} holder(s)
                                </span>
                              </summary>
                              <ActionForm action={updatePosition.bind(null, p.id)} className="mt-3 space-y-3">
                                <PositionFields idPrefix={p.id} position={p} unitOptions={unitOptions} />
                                <SubmitButton>Save Position</SubmitButton>
                              </ActionForm>
                              {p.is_default ? (
                                <p className="mt-3 text-xs text-muted-foreground">
                                  The team&apos;s default position, for members without a specific role. It can be renamed but
                                  not deleted.
                                </p>
                              ) : (
                                <ActionForm
                                  action={deletePosition.bind(null, p.id)}
                                  confirm={`Delete position ${p.title}?`}
                                  className="mt-3"
                                >
                                  <SubmitButton variant="destructive" pendingText="Deleting…">
                                    Delete Position
                                  </SubmitButton>
                                </ActionForm>
                              )}
                            </details>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">No positions.</p>
                    )}
                    <details className="rounded-lg border border-dashed p-3">
                      <summary className="cursor-pointer text-sm font-medium">Add Position</summary>
                      <ActionForm action={createPosition} className="mt-3 space-y-3" resetOnSuccess>
                        <PositionFields idPrefix={`new-pos-${unit.id}`} defaultUnitId={unit.id} unitOptions={unitOptions} />
                        <SubmitButton>Create Position</SubmitButton>
                      </ActionForm>
                    </details>
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-sm font-medium">Partner Owners</h3>
                    <p className="text-xs text-muted-foreground">
                      Partnerships people who handle parts sourcing for this unit.
                    </p>
                    {unitOwners.length ? (
                      <ul className="flex flex-wrap gap-2">
                        {unitOwners.map((o) => (
                          <li key={o.id} className="flex items-center gap-1 rounded-md border py-0.5 pl-2 text-sm">
                            <Link href={`/people/${o.person!.id}`} className="hover:underline">
                              {personName(o.person!)}
                            </Link>
                            <ActionForm action={removePartnerOwner.bind(null, o.id)}>
                              <SubmitButton
                                variant="ghost"
                                size="icon-sm"
                                pendingText="…"
                                aria-label={`Remove ${personName(o.person!)}`}
                              >
                                ×
                              </SubmitButton>
                            </ActionForm>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <ActionForm action={addPartnerOwner} className="flex flex-wrap items-end gap-2" resetOnSuccess>
                      <input type="hidden" name="unit_id" value={unit.id} />
                      <div className="min-w-48 flex-1 space-y-1.5 sm:max-w-xs">
                        <Label htmlFor={`owner-${unit.id}`} className="sr-only">
                          Person
                        </Label>
                        <NativeSelect id={`owner-${unit.id}`} name="person_id" required defaultValue="">
                          <option value="" disabled>
                            Choose person…
                          </option>
                          {people
                            .filter((p) => !unitOwners.some((o) => o.person!.id === p.id))
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {personName(p)}
                              </option>
                            ))}
                        </NativeSelect>
                      </div>
                      <SubmitButton variant="outline">Add Owner</SubmitButton>
                    </ActionForm>
                  </section>
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function UnitFields({
  idPrefix,
  unit,
  parentOptions,
}: {
  idPrefix: string;
  unit?: Unit;
  parentOptions: UnitOption[];
}) {
  const id = (n: string) => `${idPrefix}-${n}`;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor={id("name")}>Name</Label>
        <Input id={id("name")} name="name" defaultValue={unit?.name} required maxLength={100} autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("slug")}>Slug</Label>
        <Input
          id={id("slug")}
          name="slug"
          defaultValue={unit?.slug}
          required
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          placeholder="battery…"
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("kind")}>Kind</Label>
        <NativeSelect id={id("kind")} name="kind" defaultValue={unit?.kind ?? "team"}>
          {Constants.public.Enums.unit_kind.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("parent")}>Parent unit</Label>
        <NativeSelect id={id("parent")} name="parent_id" defaultValue={unit?.parent_id ?? ""}>
          <option value="">None (top level)</option>
          {parentOptions.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("sort")}>Sort order</Label>
        <Input id={id("sort")} name="sort_order" type="number" inputMode="numeric" defaultValue={unit?.sort_order ?? 0} autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("color")}>Color (optional)</Label>
        <Input
          id={id("color")}
          name="color"
          defaultValue={unit?.color ?? ""}
          pattern="#[0-9a-fA-F]{6}"
          placeholder="#a40d26…"
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={id("desc")}>Description (optional)</Label>
        <Textarea id={id("desc")} name="description" defaultValue={unit?.description ?? ""} maxLength={2000} rows={2} />
      </div>
    </div>
  );
}

function PositionFields({
  idPrefix,
  position,
  defaultUnitId,
  unitOptions,
}: {
  idPrefix: string;
  position?: Position;
  defaultUnitId?: string;
  unitOptions: UnitOption[];
}) {
  const id = (n: string) => `${idPrefix}-${n}`;
  // A default position stays in its team and can't lead: only its name and details change.
  const fixed = position?.is_default ?? false;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fixed ? <input type="hidden" name="unit_id" value={position!.unit_id} /> : null}
      <div className="space-y-1.5">
        <Label htmlFor={id("title")}>Title</Label>
        <Input id={id("title")} name="title" defaultValue={position?.title} required maxLength={150} autoComplete="off" />
      </div>
      {fixed ? null : (
      <div className="space-y-1.5">
        <Label htmlFor={id("unit")}>Unit</Label>
        <NativeSelect id={id("unit")} name="unit_id" defaultValue={position?.unit_id ?? defaultUnitId}>
          {unitOptions.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      )}
      {fixed ? null : (
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={id("leads")}>Leads team (opens below this position in the org chart)</Label>
        <NativeSelect id={id("leads")} name="leads_unit_id" defaultValue={position?.leads_unit_id ?? ""}>
          <option value="">None</option>
          {unitOptions
            .filter((o) => o.id !== (position?.unit_id ?? defaultUnitId))
            .map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
        </NativeSelect>
      </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor={id("max")}>Max holders (empty = unlimited)</Label>
        <Input
          autoComplete="off"
          id={id("max")}
          name="max_holders"
          type="number"
          inputMode="numeric"
          min={1}
          defaultValue={position?.max_holders ?? ""}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("sort")}>Sort order</Label>
        <Input id={id("sort")} name="sort_order" type="number" inputMode="numeric" defaultValue={position?.sort_order ?? 0} autoComplete="off" />
      </div>
      {fixed ? null : (
      <div className="flex items-center gap-2 sm:col-span-2">
        <input
          id={id("lead")}
          name="is_lead"
          type="checkbox"
          defaultChecked={position?.is_lead ?? false}
          className="size-4 accent-[var(--primary)]"
        />
        <Label htmlFor={id("lead")}>Lead position</Label>
      </div>
      )}
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={id("desc")}>Description (optional)</Label>
        <Textarea id={id("desc")} name="description" defaultValue={position?.description ?? ""} maxLength={2000} rows={2} />
      </div>
    </div>
  );
}
