import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { dispatchPendingPush } from "@/lib/push/dispatch";
import { createAdminClient } from "@/lib/supabase/admin";

// Daily job (vercel.json): "due tomorrow" and "overdue" task notifications, partner reminders
// (follow-ups, obligations, contracts ending), then push delivery for anything still pending. Vercel Cron sends `Authorization: Bearer $CRON_SECRET`.

export const dynamic = "force-dynamic";

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const supabase = createAdminClient();
  const { data: created, error } = await supabase.rpc("create_due_notifications");
  if (error) {
    console.error("create_due_notifications failed", error);
    return NextResponse.json({ error: "create_due_notifications failed" }, { status: 500 });
  }
  const { data: partnerReminders, error: partnerError } = await supabase.rpc("create_partner_reminders");
  if (partnerError) {
    console.error("create_partner_reminders failed", partnerError);
    return NextResponse.json({ error: "create_partner_reminders failed" }, { status: 500 });
  }
  const push = await dispatchPendingPush();
  return NextResponse.json({ created, partnerReminders, ...push });
}
