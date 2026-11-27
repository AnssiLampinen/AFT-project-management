import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CONTACT_KIND_LABEL, VISIBILITY_LABEL, type ContactKind, type ContactVisibility } from "@/lib/contact";
import { Constants } from "@/lib/database.types";

type Values = { kind: ContactKind; label: string | null; value: string; visibility: ContactVisibility };

/** Inputs for one contact field. `idPrefix` keeps label/input ids unique per row. */
export function ContactFieldInputs({ idPrefix, values }: { idPrefix: string; values?: Values }) {
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className="grid gap-3 sm:grid-cols-[8rem_1fr_1.5fr_9rem]">
      <div className="space-y-1.5">
        <Label htmlFor={id("kind")}>Type</Label>
        <NativeSelect id={id("kind")} name="kind" defaultValue={values?.kind ?? "phone"}>
          {Constants.public.Enums.contact_field_kind.map((k) => (
            <option key={k} value={k}>
              {CONTACT_KIND_LABEL[k]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("label")}>Label (optional)</Label>
        <Input id={id("label")} name="label" defaultValue={values?.label ?? ""} maxLength={100} autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("value")}>Value</Label>
        <Input
          id={id("value")}
          name="value"
          defaultValue={values?.value ?? ""}
          required
          maxLength={500}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("visibility")}>Visible to</Label>
        <NativeSelect id={id("visibility")} name="visibility" defaultValue={values?.visibility ?? "only_me"}>
          {Constants.public.Enums.contact_visibility.map((v) => (
            <option key={v} value={v}>
              {VISIBILITY_LABEL[v]}
            </option>
          ))}
        </NativeSelect>
      </div>
    </div>
  );
}
