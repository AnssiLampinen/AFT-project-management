import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

type Client = SupabaseClient<Database>;

export type IntroStep = { key: string; label: string; href: string; done: boolean };

export type IntroState = {
  guideRead: boolean;
  pushOn: boolean;
  dismissed: boolean;
};

/** Setup steps for the portal itself: only what a member needs to use it. */
export function introSteps(s: IntroState): IntroStep[] {
  return [
    { key: "guide", label: "Read the portal guide", href: "/guide", done: s.guideRead },
    { key: "push", label: "Turn on notifications on your phone", href: "/notifications/settings", done: s.pushOn },
  ];
}

/** Show the card until every step is done or the member hides it. */
export const showIntro = (s: IntroState) => !s.dismissed && introSteps(s).some((step) => !step.done);

export async function fetchIntroState(supabase: Client, person: { id: string }): Promise<IntroState> {
  const [intro, push] = await Promise.all([
    supabase.from("portal_intro").select("guide_read_at, dismissed_at").eq("person_id", person.id).maybeSingle(),
    supabase.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("person_id", person.id),
  ]);
  return {
    guideRead: !!intro.data?.guide_read_at,
    pushOn: (push.count ?? 0) > 0,
    dismissed: !!intro.data?.dismissed_at,
  };
}
