import { AdminTabs } from "./admin-tabs";
import { notFound } from "next/navigation";
import { can, getMember } from "@/lib/auth/session";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const member = await getMember();
  if (!can(member, "admin") && !can(member, "manage_org")) notFound();

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
        <AdminTabs />
      </div>
      {children}
    </div>
  );
}
