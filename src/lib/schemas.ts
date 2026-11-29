import { z } from "zod";
import { Constants } from "@/lib/database.types";
import { isAllowedEmail } from "@/lib/auth/email";

const E = Constants.public.Enums;

/** Trimmed optional text: empty string becomes null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const requiredText = (max: number) => z.string().trim().min(1, "required").max(max);

export const optionalDate = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.iso.date().nullable());

export const uuid = z.uuid();

export const profileSchema = z.object({
  full_name: requiredText(200),
  display_name: optionalText(100),
  bio: optionalText(2000),
  joined_on: optionalDate,
});

export const contactFieldSchema = z.object({
  kind: z.enum(E.contact_field_kind),
  label: optionalText(100),
  value: requiredText(500),
  visibility: z.enum(E.contact_visibility),
});

export const unitSchema = z.object({
  name: requiredText(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lowercase letters, numbers and dashes"),
  kind: z.enum(E.unit_kind),
  parent_id: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid().nullable()),
  description: optionalText(2000),
  sort_order: z.coerce.number().int().min(-1000).max(1000).default(0),
  color: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.string().regex(/^#[0-9a-fA-F]{6}$/, "use a hex color like #a40d26").nullable()),
});

export const positionSchema = z.object({
  unit_id: uuid,
  title: requiredText(150),
  description: optionalText(2000),
  is_lead: z
    .string()
    .optional()
    .transform((v) => v === "on"),
  sort_order: z.coerce.number().int().min(-1000).max(1000).default(0),
  leads_unit_id: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid().nullable()),
  max_holders: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number().int().min(1).max(1000).nullable()),
});

export const assignmentSchema = z.object({
  person_id: uuid,
  position_id: uuid,
  kind: z.enum(E.assignment_kind),
  started_on: z.iso.date(),
});

export const endAssignmentSchema = z.object({
  id: uuid,
  ended_on: z.iso.date(),
});

export const permissionSchema = z.object({
  person_id: uuid,
  permission: z.enum(E.app_permission),
});

// ---------------------------------------------------------------------------
// Tasks (phase 2)
// ---------------------------------------------------------------------------

const optionalId = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.uuid().nullable());

const datesInOrder = (v: { start_date: string | null; due_date: string | null }) =>
  !v.start_date || !v.due_date || v.due_date >= v.start_date;
const datesMessage = { message: "must be on or after the start date", path: ["due_date"] };

export const taskSchema = z
  .object({
    title: requiredText(300),
    description: optionalText(20000),
    unit_id: optionalId,
    milestone_id: optionalId,
    status: z.enum(E.task_status).default("todo"),
    priority: z.enum(E.task_priority).default("normal"),
    start_date: optionalDate,
    due_date: optionalDate,
    progress: z
      .string()
      .optional()
      .transform((v) => (v ? Number(v) : null))
      .pipe(z.number().int().min(0).max(100).nullable()),
    estimated_hours: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? Number(v.replace(",", ".")) : null))
      .pipe(z.number({ error: "estimated hours: use a number" }).min(0).max(100_000).multipleOf(0.01).nullable()),
  })
  .refine(datesInOrder, datesMessage);

export const newTaskSchema = taskSchema.and(z.object({ parent_task_id: optionalId }));

export const taskStatusSchema = z.enum(E.task_status);

export const milestoneSchema = z
  .object({
    title: requiredText(200),
    description: optionalText(10000),
    unit_id: optionalId,
    owner_id: optionalId,
    status: z.enum(E.milestone_status).default("planned"),
    start_date: optionalDate,
    due_date: optionalDate,
  })
  .refine(datesInOrder, datesMessage);

export const commentSchema = z.object({ body: requiredText(10000) });

export const linkSchema = z.object({
  url: z
    .string()
    .trim()
    .max(2000)
    .pipe(z.url({ protocol: /^https$/, error: "use an https:// link" })),
  title: optionalText(300),
});

export const assigneeSchema = z.object({ person_id: uuid });
export const dependencySchema = z.object({ depends_on_task_id: uuid });

// ---------------------------------------------------------------------------
// Parts (phase 2)
// ---------------------------------------------------------------------------

/** Optional non-negative euro amount ("12,50" accepted). */
export const optionalEur = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v.replace(",", ".")) : null))
  .pipe(z.number({ error: "use a number" }).min(0).max(10_000_000).multipleOf(0.01).nullable());

export const quantitySchema = z
  .string()
  .trim()
  .transform((v) => Number(v.replace(",", ".")))
  .pipe(z.number({ error: "use a number" }).positive("must be more than 0").max(1_000_000));

/** Hours one person worked on a task on one day. Without person_id, the hours are the caller's. */
export const timeEntrySchema = z.object({
  person_id: optionalId,
  worked_on: z.iso.date({ error: "date: use a valid date" }),
  hours: z
    .string()
    .trim()
    .transform((v) => Number(v.replace(",", ".")))
    .pipe(z.number({ error: "hours: use a number" }).positive("hours: must be more than 0").max(24, "hours: at most 24 a day").multipleOf(0.01)),
  note: optionalText(500),
});

/** Editing an entry: the person stays, date, hours and note change. */
export const timeEntryEditSchema = timeEntrySchema.omit({ person_id: true });

/** A cost line on a task besides its linked part requests. */
export const taskCostItemSchema = z.object({
  name: requiredText(200),
  quantity: quantitySchema,
  estimated_unit_price_eur: optionalEur,
  actual_unit_price_eur: optionalEur,
  notes: optionalText(1000),
});

/** Fields the requester (and handler) can edit. */
export const partRequestSchema = z.object({
  name: requiredText(200),
  description: optionalText(10000),
  quantity: quantitySchema,
  unit_id: uuid,
  needed_by: optionalDate,
  estimated_unit_price_eur: optionalEur,
});

export const newPartRequestSchema = partRequestSchema.and(z.object({ task_id: optionalId }));

/** Sourcing fields: only the handler or a parts manager (enforced by a trigger). */
export const partSourcingSchema = z.object({
  sourcing_method: z.enum(E.sourcing_method),
  handler_id: optionalId,
  quantity: quantitySchema,
  estimated_unit_price_eur: optionalEur,
  actual_unit_price_eur: optionalEur,
  paid_unit_price_eur: optionalEur,
  expected_on: optionalDate,
});

export const partStatusSchema = z.enum(E.part_status);

/** Editable details of a candidate supplier. */
export const partSupplierDetailsSchema = z.object({
  quoted_unit_price_eur: optionalEur,
  note: optionalText(1000),
});

/** A candidate supplier: an existing company or a new one by name, with an optional quote. */
export const partSupplierSchema = z
  .object({
    company_id: optionalId,
    new_company: optionalText(200),
    quoted_unit_price_eur: optionalEur,
    note: optionalText(1000),
  })
  .refine((v) => v.company_id || v.new_company, { message: "pick a company or type a new one", path: ["company_id"] });
export const taskPartSchema = z.object({ part_request_id: uuid });
export const partTaskSchema = z.object({ task_id: uuid });

// ---------------------------------------------------------------------------
// Inventory (phase 2)
// ---------------------------------------------------------------------------

/** Optional amount >= 0 ("2,5" accepted). */
const optionalAmount = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v.replace(",", ".")) : null))
  .pipe(z.number({ error: "use a number" }).min(0).max(1_000_000).nullable());

const optionalHttps = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.url({ protocol: /^https$/, error: "use an https:// link" }).nullable());

/** An https:// link, or a page in the portal itself such as /guide. */
const optionalStepLink = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(
    z.union([z.string().regex(/^\/[A-Za-z0-9][^\s]*$/), z.url({ protocol: /^https$/ })], {
      error: "use an https:// link or a portal path like /guide",
    }).nullable(),
  );

export const inventoryItemSchema = z.object({
  name: requiredText(200),
  description: optionalText(5000),
  category: optionalText(100),
  unit_id: optionalId,
  location: optionalText(200),
  uom: z.string().trim().min(1, "required").max(20).default("pcs"),
  min_quantity: optionalAmount,
  link_url: optionalHttps,
});

export const newInventoryItemSchema = inventoryItemSchema.and(
  z.object({ initial_quantity: optionalAmount, part_request_id: optionalId }),
);

export const recordMovementSchema = z.object({
  action: z.enum(["used", "borrowed", "returned", "received", "lost", "count"]),
  amount: z
    .string()
    .trim()
    .transform((v) => Number(v.replace(",", ".")))
    .pipe(z.number({ error: "use a number" }).min(0).max(1_000_000)),
  task_id: optionalId,
  note: optionalText(1000),
});

// ---------------------------------------------------------------------------
// Onboarding (phase 3)
// ---------------------------------------------------------------------------

export const onboardingTemplateSchema = z.object({
  title: requiredText(200),
  description: optionalText(5000),
  unit_id: optionalId,
  position_id: optionalId,
});

export const onboardingStepSchema = z.object({
  title: requiredText(300),
  description: optionalText(5000),
  link_url: optionalStepLink,
});

export const newMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine(isAllowedEmail, "must be an @aaltoformulateam.fi address"),
  full_name: requiredText(200),
});

export const partnerOwnerSchema = z.object({
  unit_id: uuid,
  person_id: uuid,
});

// ---------------------------------------------------------------------------
// Partners (phase 4)
// ---------------------------------------------------------------------------

/** Public company fields. */
export const companySchema = z.object({
  name: requiredText(200),
  website: optionalHttps.refine((v) => v === null || v.length <= 500, "link is too long"),
  logo_url: optionalHttps,
  field: optionalText(100),
  about: optionalText(2000),
});

/** A company any member can add to the uncontacted list. */
export const uncontactedCompanySchema = companySchema.omit({ logo_url: true });

/** Private pipeline fields (company_profiles). */
export const companyProfileSchema = z.object({
  status: z.enum(E.company_status),
  drive_folder_url: optionalHttps,
  notes: optionalText(20000),
  next_follow_up_on: optionalDate,
});

export const newCompanySchema = companySchema.and(z.object({ status: z.enum(E.company_status), owner_id: optionalId }));

export const companyContactSchema = z.object({
  name: requiredText(200),
  title: optionalText(200),
  email: z
    .string()
    .trim()
    .max(320)
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.email({ error: "use a valid email" }).nullable()),
  phone: optionalText(50),
  notes: optionalText(5000),
  is_primary: z
    .string()
    .optional()
    .transform((v) => v === "on"),
});

export const interactionSchema = z.object({
  occurred_on: z.iso.date(),
  kind: z.enum(E.interaction_kind),
  summary: requiredText(5000),
  next_follow_up_on: optionalDate,
});

export const companyOwnerSchema = z.object({ person_id: uuid });

/** Euro amount that defaults to 0 when left empty. */
const eurOrZero = optionalEur.transform((v) => v ?? 0);

/** Optional link to a Google Drive file or Google Doc (contract documents). */
const googleDocUrl = optionalHttps.refine(
  (v) => v === null || /^https:\/\/(drive|docs)\.google\.com\//.test(v),
  "use a Google Drive or Google Docs link",
);

export const contractSchema = z
  .object({
    season_start_year: z.coerce.number().int().min(2000).max(2100),
    tier: z.enum(E.partner_tier),
    status: z.enum(E.contract_status),
    start_on: optionalDate,
    end_on: optionalDate,
    cash_value_eur: eurOrZero,
    in_kind_value_eur: eurOrZero,
    drive_url: googleDocUrl,
    notes: optionalText(10000),
  })
  .refine((c) => !c.start_on || !c.end_on || c.end_on >= c.start_on, {
    message: "end date must be on or after the start date",
    path: ["end_on"],
  });

export const obligationSchema = z.object({
  title: requiredText(300),
  description: optionalText(5000),
  due_on: optionalDate,
  responsible_id: optionalId,
});

export const obligationStatusSchema = z.enum(E.obligation_status);

/** One in-kind item on a contract: what the partner gives, estimated unit price and count. */
export const contractItemSchema = z.object({
  name: requiredText(300),
  unit_price_eur: eurOrZero,
  quantity: quantitySchema,
  notes: optionalText(2000),
  inventory_item_id: optionalId,
});
