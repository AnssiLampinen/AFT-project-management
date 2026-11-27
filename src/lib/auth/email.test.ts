import { describe, expect, it } from "vitest";
import { isAllowedEmail } from "./email";
import { safeNextPath } from "./redirect";

describe("isAllowedEmail", () => {
  it.each(["member@aaltoformulateam.fi", "First.Last@AaltoFormulaTeam.FI"])("allows %s", (e) =>
    expect(isAllowedEmail(e)).toBe(true),
  );

  it.each([
    "someone@gmail.com",
    "x@aaltoformulateam.fi.evil.com",
    "x@sub.aaltoformulateam.fi",
    "x@evilaaltoformulateam.fi",
    "a@b@aaltoformulateam.fi",
    "@aaltoformulateam.fi",
    "has space@aaltoformulateam.fi",
    "",
    null,
    undefined,
  ])("rejects %s", (e) => expect(isAllowedEmail(e)).toBe(false));
});

describe("safeNextPath", () => {
  it.each([
    ["/org", "/org"],
    ["/people/123?x=1", "/people/123?x=1"],
    [null, "/"],
    ["https://evil.com", "/"],
    ["//evil.com", "/"],
    ["/\\evil.com", "/"],
    ["/login", "/"],
    ["/auth/callback", "/"],
  ])("%s -> %s", (input, expected) => expect(safeNextPath(input)).toBe(expected));
});
