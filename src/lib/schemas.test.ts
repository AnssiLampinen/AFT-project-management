import { describe, expect, it } from "vitest";
import { dbMessage } from "./actions";
import {
  contactFieldSchema,
  contractItemSchema,
  contractSchema,
  newMemberSchema,
  onboardingStepSchema,
  positionSchema,
  profileSchema,
  unitSchema,
} from "./schemas";

describe("schemas", () => {
  it("profile: empty optionals become null", () => {
    expect(profileSchema.parse({ full_name: " Ada ", display_name: "", bio: "", joined_on: "" })).toEqual({
      full_name: "Ada",
      display_name: null,
      bio: null,
      joined_on: null,
    });
  });

  it("profile: rejects empty name and bad date", () => {
    expect(profileSchema.safeParse({ full_name: "  " }).success).toBe(false);
    expect(profileSchema.safeParse({ full_name: "A", joined_on: "27.11.2026" }).success).toBe(false);
  });

  it("contact field: defaults are not assumed, visibility must be valid", () => {
    expect(contactFieldSchema.safeParse({ kind: "phone", value: "1", visibility: "public" }).success).toBe(false);
    expect(contactFieldSchema.parse({ kind: "phone", value: "123", visibility: "only_me" }).label).toBeNull();
  });

  it("unit: normalizes slug, parent and color", () => {
    const u = unitSchema.parse({ name: "Battery", slug: "Battery", kind: "subteam", parent_id: "", color: "" });
    expect(u).toMatchObject({ slug: "battery", parent_id: null, color: null, sort_order: 0 });
    expect(unitSchema.safeParse({ name: "x", slug: "bad slug", kind: "team" }).success).toBe(false);
  });

  it("position: checkbox and empty max_holders", () => {
    const p = positionSchema.parse({
      unit_id: "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
      title: "Lead",
      is_lead: "on",
      max_holders: "",
    });
    expect(p).toMatchObject({ is_lead: true, max_holders: null });
    expect(positionSchema.parse({ unit_id: "1b4e28ba-2fa1-41d2-883f-0016d3cca427", title: "x" }).is_lead).toBe(false);
  });

  it("new member: only team emails", () => {
    expect(newMemberSchema.safeParse({ email: "x@gmail.com", full_name: "X" }).success).toBe(false);
    expect(newMemberSchema.parse({ email: " X@AaltoFormulaTeam.fi ", full_name: "X" }).email).toBe("x@aaltoformulateam.fi");
  });

  it("contract: document link must be Google Drive or Docs", () => {
    const base = { season_start_year: "2026", tier: "gold", status: "signed" };
    expect(contractSchema.safeParse({ ...base, drive_url: "https://example.com/c.pdf" }).success).toBe(false);
    expect(contractSchema.parse({ ...base, drive_url: "https://drive.google.com/file/d/x" }).drive_url).toBe(
      "https://drive.google.com/file/d/x",
    );
    expect(contractSchema.parse({ ...base, drive_url: "" }).drive_url).toBeNull();
  });

  it("contract item: price defaults to 0, count must be positive", () => {
    expect(contractItemSchema.parse({ name: "Cells", quantity: "2,5" })).toMatchObject({ unit_price_eur: 0, quantity: 2.5 });
    expect(contractItemSchema.safeParse({ name: "Cells", quantity: "0" }).success).toBe(false);
  });

  it("onboarding step: https link or portal path", () => {
    const link = (link_url: string) => onboardingStepSchema.safeParse({ title: "Step", link_url });
    expect(link("/guide").success).toBe(true);
    expect(link("https://drive.google.com/x").success).toBe(true);
    expect(link("").data?.link_url).toBeNull();
    expect(link("//evil.example").success).toBe(false);
    expect(link("http://example.com").success).toBe(false);
    expect(link("javascript:alert(1)").success).toBe(false);
  });
});

describe("dbMessage", () => {
  it("passes through our own trigger messages", () => {
    expect(dbMessage({ message: "Position is full (max 1 holder(s))", code: "23514" })).toBe(
      "Position is full (max 1 holder(s)).",
    );
    expect(dbMessage({ message: "Cannot revoke the last admin" })).toBe("Cannot revoke the last admin.");
  });

  it("hides unknown database errors", () => {
    expect(dbMessage({ message: 'relation "secret" does not exist', code: "42P01" })).toMatch(/Something went wrong/);
    expect(dbMessage({ message: "dup", code: "23505" })).toBe("That already exists.");
  });
});
