// Mirrors public.is_allowed_email() in supabase/migrations/20261127200000_core_schema.sql.
// The database (auth hook + RLS) is the real enforcement; this is for early, friendly errors.
export const ALLOWED_EMAIL_DOMAIN = "aaltoformulateam.fi";

const ALLOWED_EMAIL_RE = /^[^@\s]+@aaltoformulateam\.fi$/;

export function isAllowedEmail(email: string | null | undefined): boolean {
  return typeof email === "string" && ALLOWED_EMAIL_RE.test(email.toLowerCase());
}
