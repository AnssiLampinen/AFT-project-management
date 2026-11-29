import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

type Client = SupabaseClient<Database>;

export type IntroStep = { key: string; label: string; href: string; done: boolean };

export type IntroState = {
  guideRead: boolean;
  profileFilled: boolean;
  pushOn: boolean;
  loggedHours: boolean;
  dismissed: boolean;
};

/** The "Getting Started" steps for the portal itself, in the order a new member does them. */
export function introSteps(s: IntroState): IntroStep[] {
  return [
    { key: "guide", label: "Read the portal guide", href: "/guide", done: s.guideRead },
    { key: "profile", label: "Add a bio or your join date to your profile", href: "/me", done: s.profileFilled },
    { key: "push", label: "Turn on notifications on your phone", href: "/notifications/settings", done: s.pushOn },
    { key: "hours", label: "Log your first hours on a task", href: "/tasks?mine=1", done: s.loggedHours },
  ];
}

/** Show the card until every step is done or the member hides it. */
export const showIntro = (s: IntroState) => !s.dismissed && introSteps(s).some((step) => !step.done);

export async function fetchIntroState(
  supabase: Client,
  person: { id: string; bio: string | null; joined_on: string | null },
): Promise<IntroState> {
  const [intro, push, hours] = await Promise.all([
    supabase.from("portal_intro").select("guide_read_at, dismissed_at").eq("person_id", person.id).maybeSingle(),
    supabase.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("person_id", person.id),
    supabase.from("time_entries").select("id", { count: "exact", head: true }).eq("person_id", person.id),
  ]);
  return {
    guideRead: !!intro.data?.guide_read_at,
    profileFilled: !!(person.bio?.trim() || person.joined_on),
    pushOn: (push.count ?? 0) > 0,
    loggedHours: (hours.count ?? 0) > 0,
    dismissed: !!intro.data?.dismissed_at,
  };
}
