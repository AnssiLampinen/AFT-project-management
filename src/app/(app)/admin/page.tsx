import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { can, getMember } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const member = await getMember();
  const isAdmin = can(member, "admin");
  const managesOnboarding = can(member, "manage_onboarding");

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Link href="/admin/people" className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
        <Card className="h-full transition-colors hover:bg-muted/50">
          <CardHeader>
            <CardTitle>People</CardTitle>
            <CardDescription>
              {isAdmin
                ? "Add and remove members, grant permissions, assign positions."
                : "Assign people to positions and end assignments."}
            </CardDescription>
          </CardHeader>
        </Card>
      </Link>
      <Link href="/admin/units" className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
        <Card className="h-full transition-colors hover:bg-muted/50">
          <CardHeader>
            <CardTitle>Units &amp; Positions</CardTitle>
            <CardDescription>Edit the unit tree, positions and unit partner owners.</CardDescription>
          </CardHeader>
        </Card>
      </Link>
      {managesOnboarding ? (
        <Link
          href="/onboarding/templates"
          className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <Card className="h-full transition-colors hover:bg-muted/50">
            <CardHeader>
              <CardTitle>Onboarding Templates</CardTitle>
              <CardDescription>Step lists for new members, assigned per team or position.</CardDescription>
            </CardHeader>
          </Card>
        </Link>
      ) : null}
    </div>
  );
}
