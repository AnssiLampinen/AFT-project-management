import Link from "next/link";
import { Check, Circle } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { ProgressBar } from "@/components/tasks/task-bits";
import { dismissIntro } from "@/app/(app)/guide/actions";
import type { IntroStep } from "@/lib/portal-intro";

/** Home card for new members: first steps in the portal, ticked off as they happen. */
export function GettingStarted({ steps }: { steps: IntroStep[] }) {
  const done = steps.filter((s) => s.done).length;
  return (
    <section aria-labelledby="getting-started-h" className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="getting-started-h" className="text-lg font-semibold">
          Getting Started{" "}
          <span className="text-sm font-normal text-muted-foreground tabular-nums">
            ({done}/{steps.length})
          </span>
        </h2>
        <ActionForm action={dismissIntro}>
          <SubmitButton variant="ghost" size="sm" pendingText="…">
            Hide
          </SubmitButton>
        </ActionForm>
      </div>
      <ProgressBar value={Math.round((done / steps.length) * 100)} label="Getting started progress" />
      <ol className="space-y-1">
        {steps.map((s) => (
          <li key={s.key}>
            <Link
              href={s.href}
              className="flex items-center gap-2 rounded-md px-1 py-1.5 text-sm hover:bg-background/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {s.done ? (
                <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />
              ) : (
                <Circle aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              )}
              <span className={s.done ? "text-muted-foreground line-through" : "font-medium"}>{s.label}</span>
              <span className="sr-only">{s.done ? " (done)" : " (to do)"}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
