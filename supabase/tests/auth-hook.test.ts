// Tests the "before user created" auth hook logic as written in the migrations.
// There is no local Postgres (no Docker), so this reads the SQL and evaluates the same
// regex and return values in JS. Postgres ARE and JS regex agree for this pattern.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isAllowedEmail } from "@/lib/auth/email";

const migrationsDir = join(__dirname, "..", "migrations");
const sql = readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(migrationsDir, f), "utf8"))
  .join("\n");

function extract(re: RegExp, what: string): RegExpMatchArray {
  const m = sql.match(re);
  if (!m) throw new Error(`Could not find ${what} in migrations`);
  return m;
}

// public.is_allowed_email(email): lower(email) ~ '<pattern>'
const [, pattern] = extract(
  /function public\.is_allowed_email\(email text\)[\s\S]*?lower\(email\) ~ '([^']+)'/,
  "is_allowed_email",
);
const dbAllows = (email: string | null | undefined) =>
  typeof email === "string" && new RegExp(pattern!).test(email.toLowerCase());

const hookBody = extract(
  /function public\.hook_before_user_created\(event jsonb\)[\s\S]*?\$\$([\s\S]*?)\$\$/,
  "hook_before_user_created",
)[1]!;

/** JS model of public.hook_before_user_created(event). */
function hook(event: { user?: { email?: string | null } }) {
  return dbAllows(event.user?.email)
    ? {}
    : { error: { http_code: 403, message: "Only @aaltoformulateam.fi accounts can sign in to the AFT Portal." } };
}

describe("before-user-created auth hook", () => {
  it("checks the email from event.user.email with is_allowed_email()", () => {
    expect(hookBody).toContain("public.is_allowed_email(event -> 'user' ->> 'email')");
    expect(hookBody).toMatch(/'http_code',\s*403/);
  });

  it("is anchored to exactly @aaltoformulateam.fi", () => {
    expect(pattern).toBe("^[^@\\s]+@aaltoformulateam\\.fi$");
  });

  it.each([
    "someone@gmail.com",
    "someone@aalto.fi",
    "x@aaltoformulateam.fi.evil.com",
    "x@sub.aaltoformulateam.fi",
    "x@evilaaltoformulateam.fi",
    "a@b@aaltoformulateam.fi",
    "",
  ])("rejects non-team email %j with 403", (email) => {
    expect(hook({ user: { email } })).toMatchObject({ error: { http_code: 403 } });
  });

  it("rejects an event without an email", () => {
    expect(hook({ user: {} })).toMatchObject({ error: { http_code: 403 } });
    expect(hook({})).toMatchObject({ error: { http_code: 403 } });
  });

  it.each(["member@aaltoformulateam.fi", "Member@AaltoFormulaTeam.fi"])("allows team email %j", (email) => {
    expect(hook({ user: { email } })).toEqual({});
  });

  it("the app-side check agrees with the database check", () => {
    for (const e of ["a@aaltoformulateam.fi", "a@gmail.com", "a@x.aaltoformulateam.fi", "A@AALTOFORMULATEAM.FI"]) {
      expect(isAllowedEmail(e)).toBe(dbAllows(e));
    }
  });
});
