import Link from "next/link";
import { Check, Circle } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { dismissIntro } from "@/app/(app)/guide/actions";
import type { IntroStep } from "@/lib/portal-intro";

/** Home card for new members: the setup the portal needs, until it is done or hidden. */
export function GettingStarted({ steps }: { steps: IntroStep[] }) {
  return (
    <section aria-labelledby="getting-started-h" className="space-y-2 rounded-lg border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="getting-started-h" className="text-lg font-semibold">
          Setup
        </h2>
        <ActionForm action={dismissIntro}>
          <SubmitButton variant="ghost" size="sm" pendingText="…">
            Hide
          </SubmitButton>
        </ActionForm>
      </div>
      <ul className="space-y-1">
        {steps.map((s) => (
          <li key={s.key}>
            <Link
              href={s.href}
              className="flex items-center gap-2 rounded-md px-1 py-1.5 text-sm hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {s.done ? (
                <Check aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <Circle aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              )}
              <span className={s.done ? "text-muted-foreground" : "font-medium"}>{s.label}</span>
              <span className="sr-only">{s.done ? " (done)" : " (to do)"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
