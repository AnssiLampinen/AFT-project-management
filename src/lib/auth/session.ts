import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import type { Database } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

export type Permission = Database["public"]["Enums"]["app_permission"];
export type Person = Database["public"]["Tables"]["people"]["Row"];

export type Member = {
  person: Person;
  permissions: ReadonlySet<Permission>;
};

/** True if the member has the permission. 'admin' implies all permissions (as in has_permission()). */
export function can(member: Member, permission: Permission): boolean {
  return member.permissions.has("admin") || member.permissions.has(permission);
}

/**
 * The signed-in, active member. Redirects to /login otherwise.
 * Cached per request. UI checks only; RLS enforces the same rules in the database.
 */
export const getMember = cache(async (): Promise<Member> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) redirect("/login");

  // One round trip: the person and their permissions together.
  const { data: row } = await supabase
    .from("people")
    .select("*, person_permissions!person_permissions_person_id_fkey(permission)")
    .eq("user_id", userId)
    .is("removed_at", null)
    .maybeSingle();

  // Signed in to Supabase but not an active member (removed, or wrong domain).
  if (!row) redirect("/auth/signout?reason=not_member");

  const { person_permissions: perms, ...person } = row;
  return {
    person,
    permissions: new Set(perms.map((p) => p.permission)),
  };
});

/** For pages that need a permission: 404 instead of revealing the page exists. */
export async function requirePermission(permission: Permission): Promise<Member> {
  const member = await getMember();
  if (!can(member, permission)) notFound();
  return member;
}
