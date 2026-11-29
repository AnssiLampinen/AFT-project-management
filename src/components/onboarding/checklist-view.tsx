"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, ExternalLink } from "lucide-react";
import { setStepDone } from "@/app/(app)/onboarding/actions";
import { ProgressBar } from "@/components/tasks/task-bits";
import { checklistProgress } from "@/lib/onboarding/meta";
import { cn } from "@/lib/utils";

type Step = {
  id: string;
  title: string;
  description: string | null;
  link_url: string | null;
  done_at: string | null;
};

/**
 * One checklist with tickable steps. Ticks show at once and roll back if the server
 * refuses. `canTick` is a UI hint; RLS decides.
 */
export function ChecklistView({
  title,
  steps,
  canTick,
  headingLevel = 2,
  footer,
}: {
  title: string;
  steps: Step[];
  canTick: boolean;
  headingLevel?: 2 | 3;
  footer?: React.ReactNode;
}) {
  const [optimistic, setOptimistic] = React.useOptimistic(steps, (state, change: { id: string; done: boolean }) =>
    state.map((s) => (s.id === change.id ? { ...s, done_at: change.done ? new Date().toISOString() : null } : s)),
  );
  const [, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const progress = checklistProgress(optimistic);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const id = React.useId();

  function toggle(step: Step, done: boolean) {
    setError(null);
    startTransition(async () => {
      setOptimistic({ id: step.id, done });
      const result = await setStepDone(step.id, done);
      if (result.status === "error") setError(result.message ?? "Could not save.");
    });
  }

  return (
    <section aria-labelledby={id} className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Heading id={id} className="text-lg font-semibold">
          {title}
        </Heading>
        <span className="text-sm text-muted-foreground tabular-nums">
          {progress.total && progress.done === progress.total ? "Done" : `${progress.done}/${progress.total} done`}
        </span>
      </div>
      {progress.total ? <ProgressBar value={progress.percent} label={`${title} progress`} /> : null}
      {optimistic.length ? (
        <ul className="space-y-1">
          {optimistic.map((s) => {
            const done = Boolean(s.done_at);
            return (
              <li key={s.id} className="flex gap-3 rounded-md px-1 py-1.5">
                {canTick ? (
                  <input
                    id={`step-${s.id}`}
                    type="checkbox"
                    checked={done}
                    onChange={(e) => toggle(s, e.target.checked)}
                    className="mt-0.5 size-5 shrink-0 accent-primary"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border",
                      done && "border-primary bg-primary text-primary-foreground",
                    )}
                  >
                    {done ? <Check className="size-3.5" /> : null}
                  </span>
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  {canTick ? (
                    <label
                      htmlFor={`step-${s.id}`}
                      className={cn("block cursor-pointer text-sm font-medium break-words", done && "text-muted-foreground line-through")}
                    >
                      {s.title}
                    </label>
                  ) : (
                    <p className={cn("text-sm font-medium break-words", done && "text-muted-foreground line-through")}>
                      {s.title}
                      <span className="sr-only">{done ? " (done)" : " (not done)"}</span>
                    </p>
                  )}
                  {s.description ? (
                    <p className="text-sm whitespace-pre-wrap break-words text-muted-foreground">{s.description}</p>
                  ) : null}
                  {s.link_url ? <StepLink href={s.link_url} /> : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">This checklist has no steps.</p>
      )}
      <p aria-live="polite" className="text-sm text-destructive">
        {error}
      </p>
      {footer}
    </section>
  );
}

/** A step's link: portal pages open in place, outside links in a new tab. */
export function StepLink({ href }: { href: string }) {
  const cls = "inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline";
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={cls}>
        <ArrowRight aria-hidden="true" className="size-3.5" />
        Open
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      <ExternalLink aria-hidden="true" className="size-3.5" />
      Open link
    </a>
  );
}
