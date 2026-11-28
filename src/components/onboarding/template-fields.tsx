import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Option = { id: string; label: string };

/** Template fields shared by the new and edit forms. */
export function TemplateFields({
  values = {},
  units,
  positions,
}: {
  values?: { title?: string; description?: string | null; unit_id?: string | null; position_id?: string | null };
  units: Option[];
  positions: Option[];
}) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="tpl-title">Title</Label>
        <Input
          id="tpl-title"
          name="title"
          required
          maxLength={200}
          defaultValue={values.title}
          placeholder="e.g. Welcome to AFT…"
          autoComplete="off"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="tpl-description">Description (optional)</Label>
        <Textarea id="tpl-description" name="description" rows={2} maxLength={5000} defaultValue={values.description ?? ""} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="tpl-unit">For team</Label>
          <NativeSelect id="tpl-unit" name="unit_id" defaultValue={values.unit_id ?? ""}>
            <option value="">Everyone</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tpl-position">For position (optional)</Label>
          <NativeSelect id="tpl-position" name="position_id" defaultValue={values.position_id ?? ""}>
            <option value="">Any position</option>
            {positions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        A team template is also suggested for members of its subteams. A position template is suggested to its holders.
      </p>
    </>
  );
}
