import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { isPushEndpoint } from "./endpoints";

// Push delivery. Notification rows are created by database triggers; this sends the ones
// that have not been pushed yet to each recipient's devices. Claiming marks them pushed
// atomically (claim_push_notifications), so concurrent runs never double-send.

let configured: boolean | null = null;

function configure(): boolean {
  if (configured !== null) return configured;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT ?? "mailto:contact@aaltoformulateam.fi";
  configured = Boolean(publicKey && privateKey && process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (configured) webpush.setVapidDetails(subject, publicKey!, privateKey!);
  else console.warn("Push disabled: VAPID keys or service role key missing.");
  return configured;
}

export type PushPayload = { title: string; body: string | null; url: string | null; tag: string };

export type DispatchResult = { claimed: number; sent: number; removed: number };

/** Send every pending notification. Safe to call often; does nothing when push isn't configured. */
export async function dispatchPendingPush(): Promise<DispatchResult> {
  const result: DispatchResult = { claimed: 0, sent: 0, removed: 0 };
  if (!configure()) return result;
  const supabase = createAdminClient();

  const { data: rows, error } = await supabase.rpc("claim_push_notifications", { p_limit: 200 });
  if (error) throw new Error(`claim_push_notifications: ${error.message}`);
  if (!rows?.length) return result;
  result.claimed = rows.length;

  const people = [...new Set(rows.map((r) => r.person_id))];
  const [subs, prefs] = await Promise.all([
    supabase.from("push_subscriptions").select("id, person_id, endpoint, p256dh, auth").in("person_id", people),
    supabase
      .from("notification_preferences")
      .select("person_id, type")
      .in("person_id", people)
      .eq("push_enabled", false),
  ]);
  if (subs.error) throw new Error(`push_subscriptions: ${subs.error.message}`);
  if (prefs.error) throw new Error(`notification_preferences: ${prefs.error.message}`);

  const muted = new Set(prefs.data.map((p) => `${p.person_id}:${p.type}`));
  const used = new Set<string>();
  const gone = new Set<string>();

  await Promise.all(
    rows.flatMap((n) => {
      if (muted.has(`${n.person_id}:${n.type}`)) return [];
      const payload: PushPayload = { title: n.title, body: n.body, url: n.url, tag: n.id };
      return subs.data
        .filter((s) => s.person_id === n.person_id && isPushEndpoint(s.endpoint))
        .map(async (s) => {
          try {
            await webpush.sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              JSON.stringify(payload),
              { TTL: 60 * 60 * 24, urgency: "normal" },
            );
            used.add(s.id);
            result.sent++;
          } catch (e) {
            const status = (e as { statusCode?: number }).statusCode;
            // The browser dropped the subscription (uninstalled, permission revoked).
            if (status === 404 || status === 410) gone.add(s.id);
            else console.error("Push failed", status ?? e);
          }
        });
    }),
  );

  const now = new Date().toISOString();
  await Promise.all([
    gone.size ? supabase.from("push_subscriptions").delete().in("id", [...gone]) : null,
    used.size ? supabase.from("push_subscriptions").update({ last_used_at: now }).in("id", [...used]) : null,
  ]);
  result.removed = gone.size;
  return result;
}
