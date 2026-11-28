import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PushToggle } from "@/components/notifications/push-toggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getMember } from "@/lib/auth/session";
import { formatDate } from "@/lib/dates";
import { NOTIFICATION_TYPES } from "@/lib/notifications/meta";
import { check } from "@/lib/org/queries";
import { createClient } from "@/lib/supabase/server";
import { removeDevice, savePreferences } from "../actions";

export const metadata: Metadata = { title: "Notification Settings" };

/** "Chrome on Android" style label from a user agent, for the device list. */
function deviceLabel(ua: string | null): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox\//.test(ua)
      ? "Firefox"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/.test(ua)
      ? "iOS"
      : /Mac OS X/.test(ua)
        ? "macOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} on ${os}` : browser;
}

export default async function NotificationSettingsPage() {
  await getMember();
  const supabase = await createClient();
  const [prefs, devices] = await Promise.all([
    supabase.from("notification_preferences").select("type, in_app_enabled, push_enabled").then(check),
    supabase
      .from("push_subscriptions")
      .select("id, user_agent, created_at, last_used_at")
      .order("created_at")
      .then(check),
  ]);
  const byType = new Map(prefs.map((p) => [p.type, p]));

  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href="/notifications" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Notifications
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Notification Settings</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Push on This Device</CardTitle>
          <CardDescription>Get notifications on your phone or computer even when the portal is closed.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <PushToggle publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null} />
          {devices.length ? (
            <div className="space-y-2">
              <h2 className="text-sm font-medium">Devices with push on</h2>
              <ul className="divide-y rounded-lg border text-sm">
                {devices.map((d) => (
                  <li key={d.id} className="flex items-center gap-2 px-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{deviceLabel(d.user_agent)}</span>
                      <span className="block text-xs text-muted-foreground tabular-nums">
                        Added {formatDate(d.created_at.slice(0, 10))}
                        {d.last_used_at ? ` · last push ${formatDate(d.last_used_at.slice(0, 10))}` : ""}
                      </span>
                    </span>
                    <ActionForm action={removeDevice.bind(null, d.id)}>
                      <SubmitButton variant="ghost" size="icon-sm" aria-label={`Remove ${deviceLabel(d.user_agent)}`} pendingText="…">
                        <X aria-hidden="true" />
                      </SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What to Notify Me About</CardTitle>
          <CardDescription>“In app” shows it in your inbox. “Push” also sends it to your devices.</CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={savePreferences} className="space-y-4">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th scope="col" className="pb-2 font-medium">
                    Notification
                  </th>
                  <th scope="col" className="w-16 pb-2 text-center font-medium">
                    In app
                  </th>
                  <th scope="col" className="w-16 pb-2 text-center font-medium">
                    Push
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {NOTIFICATION_TYPES.map(({ type, label, hint }) => {
                  const p = byType.get(type);
                  return (
                    <tr key={type}>
                      <th scope="row" className="py-2.5 pr-2 text-left font-normal">
                        <span className="block font-medium">{label}</span>
                        <span className="block text-xs text-muted-foreground">{hint}</span>
                      </th>
                      <td className="text-center">
                        <input
                          type="checkbox"
                          name={`inapp:${type}`}
                          defaultChecked={p?.in_app_enabled ?? true}
                          aria-label={`${label}: in app`}
                          className="size-5 accent-primary"
                        />
                      </td>
                      <td className="text-center">
                        <input
                          type="checkbox"
                          name={`push:${type}`}
                          defaultChecked={p?.push_enabled ?? true}
                          aria-label={`${label}: push`}
                          className="size-5 accent-primary"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="text-xs text-muted-foreground">Turning off “In app” also stops the push for that type.</p>
            <SubmitButton pendingText="Saving…">Save Preferences</SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>
    </div>
  );
}
