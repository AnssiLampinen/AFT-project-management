import { describe, expect, it } from "vitest";
import { introSteps, showIntro, type IntroState } from "./portal-intro";

const none: IntroState = { guideRead: false, pushOn: false, dismissed: false };

describe("portal intro", () => {
  it("lists the steps in order with their state", () => {
    const steps = introSteps({ ...none, pushOn: true });
    expect(steps.map((s) => s.key)).toEqual(["guide", "push"]);
    expect(steps.filter((s) => s.done).map((s) => s.key)).toEqual(["push"]);
  });

  it("shows until all steps are done or the card is hidden", () => {
    expect(showIntro(none)).toBe(true);
    expect(showIntro({ ...none, dismissed: true })).toBe(false);
    expect(showIntro({ guideRead: true, pushOn: true, dismissed: false })).toBe(false);
  });
});
