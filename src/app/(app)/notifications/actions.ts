"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbMessage, fail, ok, type ActionState } from "@/lib/actions";
import { getMember } from "@/lib/auth/session";
import { Constants } from "@/lib/database.types";
import { isPushEndpoint } from "@/lib/push/endpoints";
import { uuid } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

// Everything here is the member's own data; RLS limits each query to their rows and the
// guard trigger lets them change only read_at on notifications.

function refresh() {
  revalidatePath("/", "layout");
}

/** Mark read and go to the notification's page. */
export async function openNotification(id: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(id).success) return fail("Invalid id.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .is("read_at", null)
    .select("url");
  if (error) return fail(dbMessage(error));
  // Already read: still navigate.
  const url =
    data[0]?.url ??
    (await supabase.from("notifications").select("url").eq("id", id).maybeSingle()).data?.url ??
    "/notifications";
  refresh();
  redirect(url.startsWith("/") && !url.startsWith("//") ? url : "/notifications");
}

export async function markAllRead(): Promise<ActionState> {
  await getMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok("All marked as read.");
}

export async function clearRead(): Promise<ActionState> {
  await getMember();
  const supabase = await createClient();
  const { error } = await supabase.from("notifications").delete().not("read_at", "is", null);
  if (error) return fail(dbMessage(error));
  refresh();
  return ok("Read notifications cleared.");
}

/** Settings form: checkboxes named `inapp:<type>` and `push:<type>`. */
export async function savePreferences(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { person } = await getMember();
  const rows = Constants.public.Enums.notification_type.map((type) => ({
    person_id: person.id,
    type,
    in_app_enabled: formData.get(`inapp:${type}`) === "on",
    push_enabled: formData.get(`push:${type}`) === "on",
  }));
  const supabase = await createClient();
  const { error } = await supabase.from("notification_preferences").upsert(rows, { onConflict: "person_id,type" });
  if (error) return fail(dbMessage(error));
  revalidatePath("/notifications/settings");
  return ok("Preferences saved.");
}

const subscriptionSchema = z.object({
  endpoint: z.string().max(1000).refine(isPushEndpoint, "not a known push service"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Called by the push toggle after the browser subscribes. */
export async function savePushSubscription(subscription: unknown, userAgent: string): Promise<ActionState> {
  const { person } = await getMember();
  const parsed = subscriptionSchema.safeParse(subscription);
  if (!parsed.success) return fail("This browser gave an invalid push subscription.");
  const supabase = await createClient();
  // An endpoint is unique; re-subscribing the same browser replaces the old row.
  await supabase.from("push_subscriptions").delete().eq("endpoint", parsed.data.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    person_id: person.id,
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
    user_agent: userAgent.slice(0, 500) || null,
  });
  if (error) return fail(dbMessage(error));
  revalidatePath("/notifications/settings");
  return ok("Push notifications are on for this device.");
}

export async function deletePushSubscription(endpoint: string): Promise<ActionState> {
  await getMember();
  if (typeof endpoint !== "string" || endpoint.length > 1000) return fail("Invalid subscription.");
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) return fail(dbMessage(error));
  revalidatePath("/notifications/settings");
  return ok("Push notifications are off for this device.");
}

/** Remove another device of mine from the settings list. */
export async function removeDevice(id: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(id).success) return fail("Invalid id.");
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("id", id);
  if (error) return fail(dbMessage(error));
  revalidatePath("/notifications/settings");
  return ok("Device removed.");
}
