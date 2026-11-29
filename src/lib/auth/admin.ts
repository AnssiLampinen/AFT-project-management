import { can, type Member } from "@/lib/auth/session";

export type AdminTab = { href: string; label: string };

/**
 * The admin pages a member may open. Admin holds everything that edits the portal's own
 * setup (members, org structure, onboarding templates); day-to-day work stays in its section.
 */
export function adminTabsFor(member: Member): AdminTab[] {
  const org = can(member, "manage_org");
  const onboarding = can(member, "manage_onboarding");
  return [
    ...(org || onboarding ? [{ href: "/admin/people", label: "People" }] : []),
    ...(org ? [{ href: "/admin/units", label: "Units & Positions" }] : []),
    ...(org ? [{ href: "/admin/org", label: "Org Chart" }] : []),
    ...(onboarding ? [{ href: "/admin/onboarding", label: "Onboarding" }] : []),
  ];
}
