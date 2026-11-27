"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/auth/email";
import { safeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

export async function signInWithGoogle(formData: FormData) {
  const next = safeNextPath(formData.get("next")?.toString());
  const h = await headers();
  const origin =
    h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;

  const callback = new URL("/auth/callback", origin);
  if (next !== "/") callback.searchParams.set("next", next);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callback.toString(),
      // hd only pre-filters the Google account picker; the auth hook enforces the domain.
      queryParams: { hd: ALLOWED_EMAIL_DOMAIN, prompt: "select_account" },
    },
  });

  if (error || !data.url) redirect("/login?error=oauth");
  redirect(data.url);
}
