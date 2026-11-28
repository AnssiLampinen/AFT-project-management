import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { getMember } from "@/lib/auth/session";
import { timeAgo } from "@/lib/notifications/meta";
import { check } from "@/lib/org/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { clearRead, markAllRead, openNotification } from "./actions";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await getMember();
  const supabase = await createClient();
  const items = await supabase
    .from("notifications")
    .select("id, title, body, url, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100)
    .then(check);
  const unread = items.filter((n) => !n.read_at).length;
  const now = new Date();

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {unread ? `${unread} unread` : "All caught up."}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/notifications/settings">
            <Settings aria-hidden="true" />
            Settings
          </Link>
        </Button>
      </div>

      {items.length ? (
        <>
          <ul className="divide-y rounded-lg border">
            {items.map((n) => (
              <li key={n.id}>
                <ActionForm action={openNotification.bind(null, n.id)}>
                  <button
                    type="submit"
                    className={cn(
                      "flex w-full gap-3 px-3 py-3 text-left hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none",
                      !n.read_at && "bg-primary/5",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-primary")}
                    />
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className={cn("block text-sm break-words", !n.read_at && "font-semibold")}>
                        {n.title}
                        {!n.read_at ? <span className="sr-only"> (unread)</span> : null}
                      </span>
                      {n.body ? (
                        <span className="line-clamp-2 block text-sm break-words text-muted-foreground">{n.body}</span>
                      ) : null}
                      <time dateTime={n.created_at} className="block text-xs text-muted-foreground tabular-nums">
                        {timeAgo(n.created_at, now)}
                      </time>
                    </span>
                  </button>
                </ActionForm>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            {unread ? (
              <ActionForm action={markAllRead}>
                <SubmitButton variant="outline" pendingText="Marking…">
                  Mark All as Read
                </SubmitButton>
              </ActionForm>
            ) : null}
            {items.length > unread ? (
              <ActionForm action={clearRead} confirm="Delete all read notifications?">
                <SubmitButton variant="ghost" pendingText="Clearing…">
                  Clear Read
                </SubmitButton>
              </ActionForm>
            ) : null}
          </div>
        </>
      ) : (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No notifications yet. You&apos;ll get them when someone assigns you, comments on your tasks or moves your
          part requests.
        </p>
      )}
    </div>
  );
}
