import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Values = {
  name?: string;
  description?: string | null;
  category?: string | null;
  unit_id?: string | null;
  location?: string | null;
  uom?: string;
  min_quantity?: number | null;
  link_url?: string | null;
};

/** Item fields shared by the new and edit forms. */
export function ItemFields({
  values = {},
  units,
  categories,
}: {
  values?: Values;
  units: { id: string; label: string }[];
  categories: string[];
}) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="item-name">Name</Label>
        <Input
          id="item-name"
          name="name"
          required
          maxLength={200}
          defaultValue={values.name}
          placeholder="e.g. M6 bolts, 20 mm…"
          autoComplete="off"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="item-category">Category (optional)</Label>
          <Input
            id="item-category"
            name="category"
            list="item-categories"
            maxLength={100}
            defaultValue={values.category ?? ""}
            placeholder="e.g. Fasteners…"
            autoComplete="off"
          />
          <datalist id="item-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="item-unit">Owning team</Label>
          <NativeSelect id="item-unit" name="unit_id" defaultValue={values.unit_id ?? ""}>
            <option value="">Shared (whole team)</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="item-location">Location (optional)</Label>
          <Input
            id="item-location"
            name="location"
            maxLength={200}
            defaultValue={values.location ?? ""}
            placeholder="e.g. Workshop shelf B2…"
            autoComplete="off"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="item-uom">Unit</Label>
            <Input
              id="item-uom"
              name="uom"
              required
              maxLength={20}
              defaultValue={values.uom ?? "pcs"}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="item-min">Low below</Label>
            <Input
              id="item-min"
              name="min_quantity"
              inputMode="decimal"
              defaultValue={values.min_quantity ?? ""}
              placeholder="Optional"
              autoComplete="off"
            />
          </div>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="item-link">Datasheet or spec link (optional)</Label>
        <Input
          autoComplete="off"
          id="item-link"
          name="link_url"
          type="url"
          defaultValue={values.link_url ?? ""}
          placeholder="https://drive.google.com/…"
          spellCheck={false}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="item-description">Notes (optional)</Label>
        <Textarea id="item-description" name="description" rows={3} maxLength={5000} defaultValue={values.description ?? ""} />
      </div>
    </>
  );
}
