import { describe, expect, it } from "vitest";
import { contactHref } from "./contact";

describe("contactHref", () => {
  it.each([
    ["phone", "+358 40 123 4567", "tel:+358401234567"],
    ["phone", "call me", null],
    ["telegram", "@aft_member", "https://t.me/aft_member"],
    ["telegram", "https://t.me/aft_member", "https://t.me/aft_member"],
    ["telegram", "bad handle!", null],
    ["linkedin", "https://www.linkedin.com/in/someone", "https://www.linkedin.com/in/someone"],
    ["linkedin", "https://evil.com/linkedin.com/in/x", null],
    ["other", "https://example.com/me", "https://example.com/me"],
    ["other", "javascript:alert(1)", null],
    ["other", "http://insecure.example.com", null],
  ] as const)("%s %j -> %j", (kind, value, expected) => {
    expect(contactHref(kind, value)).toBe(expected);
  });
});
