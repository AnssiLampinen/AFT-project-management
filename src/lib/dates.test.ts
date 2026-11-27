import { describe, expect, it } from "vitest";
import { formatDate, formatMonthRange, todayIso } from "./dates";

describe("formatMonthRange", () => {
  it("same year", () => expect(formatMonthRange("2027-01-10", "2027-03-31")).toBe("Jan–Mar 2027"));
  it("same month", () => expect(formatMonthRange("2027-01-10", "2027-01-20")).toBe("Jan 2027"));
  it("across years", () => expect(formatMonthRange("2026-11-01", "2027-02-01")).toBe("Nov 2026–Feb 2027"));
  it("open ended", () => expect(formatMonthRange("2026-11-01", null)).toBe("Nov 2026–present"));
});

describe("formatDate / todayIso", () => {
  it("formats a date", () => expect(formatDate("2027-01-03")).toBe("3 Jan 2027"));
  it("uses UTC date", () => expect(todayIso(new Date("2026-11-27T23:30:00Z"))).toBe("2026-11-27"));
});
