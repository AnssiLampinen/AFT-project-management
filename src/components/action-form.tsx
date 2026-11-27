"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * Form bound to a server action with inline success/error feedback.
 * Works without JS too (falls back to a full form post).
 */
export function ActionForm({
  action,
  children,
  className,
  confirm,
  resetOnSuccess = false,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  /** Ask before submitting (destructive actions). */
  confirm?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = React.useActionState(action, { status: "idle" });
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (resetOnSuccess && state.status === "ok") formRef.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      <FormMessage state={state} />
    </form>
  );
}

function FormMessage({ state }: { state: ActionState }) {
  return (
    <p
      aria-live="polite"
      className={cn(
        "text-sm empty:hidden",
        state.status === "error" ? "text-destructive" : "text-muted-foreground",
      )}
    >
      {state.status !== "idle" ? state.message : null}
    </p>
  );
}

export function SubmitButton({
  children,
  pendingText,
  ...props
}: React.ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button {...props} type="submit" disabled={pending || props.disabled} aria-disabled={pending}>
      {pending ? (pendingText ?? "Saving…") : children}
    </Button>
  );
}
