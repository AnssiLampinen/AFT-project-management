import { describe, expect, it } from "vitest";
import { Constants } from "@/lib/database.types";
import { NOTIFICATION_TYPES, timeAgo } from "./meta";

describe("NOTIFICATION_TYPES", () => {
  it("covers every notification type once", () => {
    expect(NOTIFICATION_TYPES.map((t) => t.type).sort()).toEqual([...Constants.public.Enums.notification_type].sort());
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-11-28T12:00:00Z");
  it("uses short relative times", () => {
    expect(timeAgo("2026-11-28T11:59:30Z", now)).toBe("just now");
    expect(timeAgo("2026-11-28T11:55:00Z", now)).toBe("5 min ago");
    expect(timeAgo("2026-11-28T09:00:00Z", now)).toBe("3 h ago");
    expect(timeAgo("2026-11-26T12:00:00Z", now)).toBe("2 d ago");
  });
  it("falls back to the date after a week", () => {
    expect(timeAgo("2026-11-01T12:00:00Z", now)).toBe("1 Nov");
  });
});
