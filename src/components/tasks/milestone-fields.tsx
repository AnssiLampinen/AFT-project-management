import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Constants } from "@/lib/database.types";
import { MILESTONE_STATUS_LABEL, type MilestoneStatus } from "@/lib/tasks/meta";
import type { Option } from "./task-fields";
import { DateInput } from "@/components/date-input";

export type MilestoneValues = {
  title: string;
  description: string | null;
  unit_id: string | null;
  owner_id: string | null;
  status: MilestoneStatus;
  start_date: string | null;
  due_date: string | null;
};

export function MilestoneFields({
  values,
  units,
  people,
  idPrefix = "m",
  isNew = false,
}: {
  values?: Partial<MilestoneValues>;
  units: Option[];
  people: Option[];
  idPrefix?: string;
  /** On create, an empty owner means "me"; on edit it means no owner. */
  isNew?: boolean;
}) {
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={id("title")}>Title</Label>
        <Input
          id={id("title")}
          name="title"
          required
          maxLength={200}
          defaultValue={values?.title}
          placeholder="e.g. Design freeze…"
          autoComplete="off"
        />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={id("description")}>Description (optional)</Label>
        <Textarea id={id("description")} name="description" rows={3} maxLength={10000} defaultValue={values?.description ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("status")}>Status</Label>
        <NativeSelect id={id("status")} name="status" defaultValue={values?.status ?? "planned"}>
          {Constants.public.Enums.milestone_status.map((s) => (
            <option key={s} value={s}>
              {MILESTONE_STATUS_LABEL[s]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("unit_id")}>Team</Label>
        <NativeSelect id={id("unit_id")} name="unit_id" defaultValue={values?.unit_id ?? ""}>
          <option value="">Whole team</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("owner_id")}>Owner</Label>
        <NativeSelect id={id("owner_id")} name="owner_id" defaultValue={values?.owner_id ?? ""}>
          <option value="">{isNew ? "Me" : "No owner"}</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={id("start_date")}>Start</Label>
          <DateInput id={id("start_date")} name="start_date" defaultValue={values?.start_date ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={id("due_date")}>Due</Label>
          <DateInput id={id("due_date")} name="due_date" defaultValue={values?.due_date ?? ""} />
        </div>
      </div>
    </div>
  );
}
