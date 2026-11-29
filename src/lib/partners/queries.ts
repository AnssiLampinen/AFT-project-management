import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { can, type Member } from "@/lib/auth/session";
import { check } from "@/lib/org/queries";
import { PERSON_COLUMNS } from "@/lib/tasks/queries";
import { TIER_ORDER, type PartnerTier } from "./meta";

type Client = SupabaseClient<Database>;

/**
 * What the member may do with private partner data, as UI hints mirroring
 * can_see_company() / can_edit_company() (RLS is the real check).
 * - seeAll: manage_partners or a current board member
 * - owned: companies the member owns (they see and edit those)
 */
export async function partnerAccess(supabase: Client, member: Member) {
  const manages = can(member, "manage_partners");
  const [{ data: board }, owned] = await Promise.all([
    manages ? Promise.resolve({ data: true }) : supabase.rpc("is_board_member"),
    supabase.from("company_owners").select("company_id").eq("person_id", member.person.id).then(check),
  ]);
  const ownedIds = new Set(owned.map((o) => o.company_id));
  return {
    manages,
    seeAll: manages || board === true,
    ownedIds,
    /** Sees the pipeline at all. */
    private: manages || board === true || ownedIds.size > 0,
    canSee: (companyId: string) => manages || board === true || ownedIds.has(companyId),
    canEdit: (companyId: string) => manages || ownedIds.has(companyId),
  };
}
export type PartnerAccess = Awaited<ReturnType<typeof partnerAccess>>;

const OWNERS = `owners:company_owners(person:people!company_owners_person_id_fkey(${PERSON_COLUMNS}))`;

type OwnerRow = { person: { id: string; full_name: string; display_name: string | null; avatar_url: string | null } | null };
const owners = (rows: OwnerRow[]) => rows.flatMap((o) => (o.person ? [o.person] : []));

/** Current-season partners grouped by tier (visible to every member). */
export async function fetchPartnerWall(supabase: Client, season?: number) {
  const tiers = await supabase.rpc("partner_tiers", season === undefined ? {} : { p_season: season }).then(check);
  if (!tiers.length) return [];
  const companies = await supabase
    .from("companies")
    .select(`id, name, website, logo_url, ${OWNERS}`)
    .in(
      "id",
      tiers.map((t) => t.company_id),
    )
    .order("name")
    .then(check);
  const tierOf = new Map(tiers.map((t) => [t.company_id, t.tier]));
  return TIER_ORDER.map((tier) => ({
    tier,
    companies: companies
      .filter((c) => tierOf.get(c.id) === tier)
      .map((c) => ({ ...c, owners: owners(c.owners) })),
  })).filter((g) => g.companies.length);
}

/** Companies with their private profile; rows the member can't see come back without one. */
export async function fetchPipeline(supabase: Client) {
  const rows = await supabase
    .from("companies")
    .select(
      `id, name, website, logo_url,
       profile:company_profiles(status, next_follow_up_on),
       ${OWNERS},
       last:interactions(occurred_on)`,
    )
    .order("name")
    .order("occurred_on", { referencedTable: "interactions", ascending: false })
    .limit(1, { referencedTable: "interactions" })
    .limit(1000)
    .then(check);
  return rows.flatMap((r) => {
    const profile = Array.isArray(r.profile) ? r.profile[0] : r.profile;
    if (!profile) return [];
    return [
      {
        id: r.id,
        name: r.name,
        website: r.website,
        logo_url: r.logo_url,
        status: profile.status,
        next_follow_up_on: profile.next_follow_up_on,
        owners: owners(r.owners),
        last_contact: r.last[0]?.occurred_on ?? null,
      },
    ];
  });
}
export type PipelineCompany = Awaited<ReturnType<typeof fetchPipeline>>[number];

/** Tier per company for a season (for pipeline badges). */
export async function fetchTierMap(supabase: Client): Promise<Map<string, PartnerTier>> {
  const tiers = await supabase.rpc("partner_tiers", {}).then(check);
  return new Map(tiers.map((t) => [t.company_id, t.tier]));
}

/** Public part of a company page. */
export async function fetchCompany(supabase: Client, id: string) {
  const row = await supabase
    .from("companies")
    .select(`id, name, website, logo_url, field, about, ${OWNERS}`)
    .eq("id", id)
    .maybeSingle()
    .then(check);
  return row ? { ...row, owners: owners(row.owners) } : null;
}

/** Private part of a company page (null when RLS hides it). */
export async function fetchCompanyPrivate(supabase: Client, id: string) {
  const [profile, contacts, interactions, contracts] = await Promise.all([
    supabase
      .from("company_profiles")
      .select("status, drive_folder_url, notes, next_follow_up_on, updated_at")
      .eq("company_id", id)
      .maybeSingle()
      .then(check),
    supabase
      .from("company_contacts")
      .select("id, name, title, email, phone, notes, is_primary")
      .eq("company_id", id)
      .order("is_primary", { ascending: false })
      .order("name")
      .then(check),
    supabase
      .from("interactions")
      .select(`id, occurred_on, kind, summary, created_at, person:people!interactions_person_id_fkey(${PERSON_COLUMNS})`)
      .eq("company_id", id)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200)
      .then(check),
    supabase
      .from("contracts")
      .select(
        `id, season_start_year, tier, status, start_on, end_on, cash_value_eur, in_kind_value_eur, drive_url, notes,
         items:contract_items(id, name, unit_price_eur, quantity, total_eur, notes, created_at,
           inventory:inventory_items(id, name, quantity, uom)),
         obligations(id, title, description, due_on, status, done_at,
           responsible:people!obligations_responsible_id_fkey(${PERSON_COLUMNS}))`,
      )
      .eq("company_id", id)
      .order("season_start_year", { ascending: false })
      .order("created_at", { ascending: false })
      .order("created_at", { referencedTable: "contract_items", ascending: true })
      .then(check),
  ]);
  return profile ? { profile, contacts, interactions, contracts } : null;
}

/** Obligations the member can see (RLS: partnership team, or their own), with company. */
export function fetchObligations(supabase: Client, options: { responsibleId?: string; openOnly: boolean }) {
  let q = supabase.from("obligations").select(
    `id, title, description, due_on, status, done_at,
     responsible:people!obligations_responsible_id_fkey(${PERSON_COLUMNS}),
     contract:contracts(id, season_start_year, company:companies(id, name, logo_url))`,
  );
  if (options.responsibleId) q = q.eq("responsible_id", options.responsibleId);
  if (options.openOnly) q = q.eq("status", "todo");
  return q
    .order("due_on", { ascending: true, nullsFirst: false })
    .limit(500)
    .then(check);
}
export type ObligationRow = Awaited<ReturnType<typeof fetchObligations>>[number];

/** Inventory items to link in-kind contract items to (editors). */
export function fetchInventoryOptions(supabase: Client) {
  return supabase.from("inventory_items").select("id, name, uom, location").order("name").limit(2000).then(check);
}
export type InventoryOption = Awaited<ReturnType<typeof fetchInventoryOptions>>[number];

/** Companies nobody has contacted yet (visible to all members; status via a definer function). */
export async function fetchUncontacted(supabase: Client) {
  const [ids, companies] = await Promise.all([
    supabase.rpc("uncontacted_company_ids").then(check),
    supabase
      .from("companies")
      .select("id, name, website, logo_url, field, about, created_at, creator:people!companies_created_by_fkey(id, full_name, display_name)")
      .order("name")
      .limit(5000)
      .then(check),
  ]);
  const open = new Set(ids.map((r) => r.company_id));
  return companies.filter((c) => open.has(c.id));
}
export type UncontactedCompany = Awaited<ReturnType<typeof fetchUncontacted>>[number];

/** Fields already in use, for suggestions. */
export async function fetchCompanyFields(supabase: Client) {
  const rows = await supabase.from("companies").select("field").not("field", "is", null).then(check);
  const seen = new Map<string, string>();
  for (const r of rows) if (r.field && !seen.has(r.field.toLowerCase())) seen.set(r.field.toLowerCase(), r.field);
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}
