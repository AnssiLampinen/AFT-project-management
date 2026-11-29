import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export type SectionTab = { key: string; label: string; href: string };

/** Pages grouped under one main-nav item. */
export const SECTIONS = {
  parts: [
    { key: "requests", label: "Requests", href: "/parts" },
    { key: "inventory", label: "Inventory", href: "/inventory" },
  ],
  team: [
    { key: "people", label: "People", href: "/people" },
    { key: "org", label: "Org", href: "/org" },
    { key: "open", label: "Open Positions", href: "/org/open" },
    { key: "onboarding", label: "Onboarding", href: "/onboarding" },
    { key: "guide", label: "Portal Guide", href: "/guide" },
  ],
  partners: [
    { key: "overview", label: "Overview", href: "/partners" },
    { key: "uncontacted", label: "Not Contacted", href: "/partners/uncontacted" },
    { key: "obligations", label: "Obligations", href: "/partners/obligations" },
    { key: "report", label: "Report", href: "/partners/report" },
  ],
} satisfies Record<string, SectionTab[]>;

/** Partner section tabs; the report is only for people with private partner access. */
export const partnerTabs = (isPrivate: boolean) => SECTIONS.partners.filter((t) => t.key !== "report" || isPrivate);

/**
 * Title, main action and tabs of a section's top-level pages. One header shape everywhere,
 * so the sub-pages need no back links or intro text.
 */
export function SectionHeader({
  title,
  tabs,
  active,
  action,
}: {
  title: string;
  tabs: SectionTab[];
  active: string;
  action?: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        {action}
      </div>
      <nav aria-label={`${title} sections`} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex w-max min-w-full gap-1 border-b">
          {tabs.map((t) => (
            <li key={t.key}>
              <Link
                href={t.href}
                aria-current={active === t.key ? "page" : undefined}
                className={cn(
                  "-mb-px flex border-b-2 border-transparent px-3 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground hover:text-foreground",
                  active === t.key && "border-primary text-foreground",
                )}
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
