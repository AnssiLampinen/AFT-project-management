import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DateInput } from "@/components/date-input";

type Values = {
  name?: string;
  description?: string | null;
  quantity?: number;
  unit_id?: string | null;
  needed_by?: string | null;
  estimated_unit_price_eur?: number | null;
};

/** Request fields shared by the new and edit forms. */
export function PartFields({
  values = {},
  units,
}: {
  values?: Values;
  units: { id: string; label: string }[];
}) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="part-name">Part</Label>
        <Input
          id="part-name"
          name="name"
          required
          maxLength={200}
          defaultValue={values.name}
          placeholder="e.g. M6 titanium bolts…"
          autoComplete="off"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="part-description">Spec and notes</Label>
        <Textarea
          id="part-description"
          name="description"
          rows={4}
          maxLength={10000}
          defaultValue={values.description ?? ""}
          placeholder="Material, dimensions, tolerances, preferred suppliers…"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="part-quantity">Quantity</Label>
          <Input
            id="part-quantity"
            name="quantity"
            required
            inputMode="decimal"
            defaultValue={values.quantity ?? 1}
            autoComplete="off"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="part-unit">Team</Label>
          <NativeSelect id="part-unit" name="unit_id" required defaultValue={values.unit_id ?? ""}>
            <option value="" disabled>
              Pick a team…
            </option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="part-needed">Needed by (optional)</Label>
          <DateInput id="part-needed" name="needed_by" defaultValue={values.needed_by ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="part-cost">Estimated unit price € (optional)</Label>
          <Input
            id="part-cost"
            name="estimated_unit_price_eur"
            inputMode="decimal"
            defaultValue={values.estimated_unit_price_eur ?? ""}
            placeholder="0.00"
            autoComplete="off"
          />
        </div>
      </div>
    </>
  );
}
