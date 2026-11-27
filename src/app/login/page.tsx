import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  domain: "Only @aaltoformulateam.fi Google accounts can sign in.",
  not_member: "Your account is not an active team member. Contact a board member if this is a mistake.",
  oauth: "Sign-in failed. Please try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const errorKey = typeof params.error === "string" ? params.error : undefined;
  const error = errorKey ? (ERRORS[errorKey] ?? ERRORS.oauth) : undefined;
  const next = typeof params.next === "string" ? params.next : "";

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <div
            aria-hidden="true"
            translate="no"
            className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand text-lg font-bold text-white"
          >
            AFT
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-balance">AFT Portal</h1>
          <p className="text-sm text-muted-foreground">
            Sign in with your @aaltoformulateam.fi Google account.
          </p>
        </div>

        {error ? (
          <Alert variant="destructive" aria-live="polite">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <form action={signInWithGoogle}>
          <input type="hidden" name="next" value={next} />
          <Button type="submit" size="lg" className="h-11 w-full text-base">
            <GoogleIcon />
            Sign In with Google
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          <Link href="/privacy" className="underline underline-offset-4 hover:text-foreground">
            Privacy Notice
          </Link>
        </p>
      </div>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5">
      <path
        fill="currentColor"
        d="M21.35 11.1H12v2.9h5.35c-.23 1.5-1.68 4.4-5.35 4.4-3.22 0-5.85-2.67-5.85-5.95S8.78 6.5 12 6.5c1.83 0 3.06.78 3.76 1.45l2.57-2.47C16.7 3.95 14.55 3 12 3 6.98 3 3 7.03 3 12s3.98 9 9 9c5.2 0 8.65-3.65 8.65-8.8 0-.6-.07-1.05-.15-1.5Z"
      />
    </svg>
  );
}
