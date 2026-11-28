import Link from "next/link";
import { cn } from "@/lib/utils";

/** Switches between part requests and inventory (both live under "Parts" in the main nav). */
export function PartsTabs({ active }: { active: "requests" | "inventory" }) {
  const tabs = [
    { key: "requests", label: "Requests", href: "/parts" },
    { key: "inventory", label: "Inventory", href: "/inventory" },
  ] as const;
  return (
    <nav aria-label="Parts sections">
      <ul className="flex gap-1 border-b">
        {tabs.map((t) => (
          <li key={t.key}>
            <Link
              href={t.href}
              aria-current={active === t.key ? "page" : undefined}
              className={cn(
                "-mb-px flex border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground",
                active === t.key && "border-primary text-foreground",
              )}
            >
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
