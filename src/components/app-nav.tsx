"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Handshake, House, ListTodo, Network, Package, Shield, UserRound, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Home", icon: House },
  { href: "/tasks", label: "Tasks", icon: ListTodo },
  { href: "/parts", label: "Parts", icon: Package },
  { href: "/partners", label: "Partners", icon: Handshake },
  { href: "/org", label: "Org", icon: Network },
  { href: "/people", label: "People", icon: Users },
  // On phones "Me" is reached through the avatar in the header, keeping the tab bar short.
  { href: "/me", label: "Me", icon: UserRound, desktopOnly: true },
] as const;

const ADMIN_ITEM = { href: "/admin", label: "Admin", icon: Shield } as const;

// Sections that live under another nav item.
const ALIASES: Record<string, string[]> = { "/parts": ["/inventory"] };

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return [href, ...(ALIASES[href] ?? [])].some((h) => pathname === h || pathname.startsWith(`${h}/`));
}

/** Top nav on desktop, fixed bottom tab bar on phones. */
export function AppNav({ showAdmin }: { showAdmin: boolean }) {
  const pathname = usePathname();
  const items = showAdmin ? [...ITEMS, ADMIN_ITEM] : ITEMS;

  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
        {items.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(pathname, href) ? "page" : undefined}
            className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-[current=page]:text-foreground aria-[current=page]:bg-muted"
          >
            {label}
          </Link>
        ))}
      </nav>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="flex">
          {items.filter((item) => !("desktopOnly" in item)).map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium text-muted-foreground",
                    active && "text-primary",
                  )}
                >
                  <Icon aria-hidden="true" className="size-5" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
