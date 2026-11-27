import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { PersonAvatar } from "@/components/person-avatar";
import { Button } from "@/components/ui/button";
import { can, getMember } from "@/lib/auth/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const member = await getMember();
  const showAdmin = can(member, "admin") || can(member, "manage_org");

  return (
    <div className="flex min-h-full flex-1 flex-col overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-4 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span
              aria-hidden="true"
              translate="no"
              className="flex size-7 items-center justify-center rounded-md bg-brand text-[0.65rem] font-bold text-white"
            >
              AFT
            </span>
            <span translate="no">Portal</span>
          </Link>
          <div className="flex-1">
            <AppNav showAdmin={showAdmin} />
          </div>
          <Link href="/me" aria-label="My profile" className="rounded-full">
            <PersonAvatar person={member.person} size="sm" />
          </Link>
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="ghost" size="sm">
              Sign Out
            </Button>
          </form>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 md:pb-10">
        {children}
      </main>
    </div>
  );
}
