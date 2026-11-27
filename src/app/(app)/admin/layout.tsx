import Link from "next/link";
import { notFound } from "next/navigation";
import { can, getMember } from "@/lib/auth/session";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const member = await getMember();
  if (!can(member, "admin") && !can(member, "manage_org")) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
        <nav aria-label="Admin" className="flex gap-1 text-sm">
          <Link href="/admin/people" className="rounded-md px-3 py-1.5 hover:bg-muted">
            People
          </Link>
          <Link href="/admin/units" className="rounded-md px-3 py-1.5 hover:bg-muted">
            Units &amp; Positions
          </Link>
        </nav>
      </div>
      {children}
    </div>
  );
}
