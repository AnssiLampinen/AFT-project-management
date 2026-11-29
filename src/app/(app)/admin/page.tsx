import { redirect } from "next/navigation";
import { adminTabsFor } from "@/lib/auth/admin";
import { getMember } from "@/lib/auth/session";

/** The admin section opens on the first tab the member may use. */
export default async function AdminPage() {
  const member = await getMember();
  redirect(adminTabsFor(member)[0]?.href ?? "/");
}
