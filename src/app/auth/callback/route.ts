import { NextResponse, type NextRequest } from "next/server";
import { isAllowedEmail } from "@/lib/auth/email";
import { safeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

// OAuth redirect target. Exchanges the PKCE code for a session cookie.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const loginWithError = (error: string) =>
    NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(error)}`, origin));

  // Supabase sends errors here, e.g. when the before-user-created hook rejects the email.
  const oauthError = searchParams.get("error_description") ?? searchParams.get("error");
  if (oauthError) {
    return loginWithError(/aaltoformulateam/i.test(oauthError) ? "domain" : "oauth");
  }

  const code = searchParams.get("code");
  if (!code) return loginWithError("oauth");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return loginWithError("oauth");

  // Defense in depth: the auth hook already blocks other domains at sign-up.
  if (!isAllowedEmail(data.user.email)) {
    await supabase.auth.signOut();
    return loginWithError("domain");
  }

  return NextResponse.redirect(new URL(next, origin));
}
