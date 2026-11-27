import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function signOut(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const url = new URL("/login", request.nextUrl.origin);
  if (request.nextUrl.searchParams.get("reason") === "not_member") {
    url.searchParams.set("error", "not_member");
  }
  return NextResponse.redirect(url, { status: 303 });
}

// POST from the sign-out button. GET is used by getMember() to end a session that
// belongs to a removed member; signing out is harmless, so it is safe as a GET.
export const POST = signOut;
export const GET = signOut;
