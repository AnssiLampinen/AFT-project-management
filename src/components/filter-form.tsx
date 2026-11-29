"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * GET filter form that applies itself: selects and checkboxes update the URL right away,
 * text inputs after a short pause in typing. Without JavaScript it still submits on Enter.
 * When the URL changes from elsewhere (e.g. a Clear link), the fields reset to match it.
 */
export function FilterForm({
  className,
  children,
  label,
}: {
  className?: string;
  children: React.ReactNode;
  /** Accessible name for the search landmark. */
  label?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = React.useTransition();
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  // Uncontrolled fields keep their DOM values across navigations; remount them when the
  // query changed for another reason than this form.
  const search = useSearchParams().toString();
  const applied = React.useRef(search);
  const [version, setVersion] = React.useState(0);
  React.useEffect(() => {
    if (search !== applied.current) {
      applied.current = search;
      setVersion((v) => v + 1);
    }
  }, [search]);

  const apply = (form: HTMLFormElement) => {
    if (timer.current) clearTimeout(timer.current);
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) if (typeof value === "string") params.append(key, value);
    const query = params.toString();
    applied.current = query;
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  };

  return (
    <form
      role="search"
      aria-label={label}
      aria-busy={pending || undefined}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        apply(e.currentTarget);
      }}
      onChange={(e) => {
        const form = e.currentTarget;
        const target = e.target as EventTarget as HTMLInputElement;
        const typing = target.tagName === "INPUT" && ["text", "search", "email", "url", "tel"].includes(target.type);
        if (!typing) return apply(form);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => apply(form), 350);
      }}
    >
      <React.Fragment key={version}>{children}</React.Fragment>
    </form>
  );
}

/**
 * Collapsible filter panel. Starts open when a filter is active and then keeps the user's
 * open/closed choice, so it doesn't snap shut while filters change.
 */
export function FilterPanel({
  active,
  count,
  children,
}: {
  /** Filters differ from the defaults: shown in the summary, and the panel starts open. */
  active: boolean;
  /** Result count shown at the end of the summary row, e.g. "12 tasks". */
  count?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(active);
  return (
    <details className="group rounded-lg border" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm select-none [&::-webkit-details-marker]:hidden">
        <span className="font-medium">Filters</span>
        <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">
          ›
        </span>
        {active ? (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">Active</span>
        ) : null}
        {count ? (
          <span className="ml-auto text-muted-foreground tabular-nums" aria-live="polite">
            {count}
          </span>
        ) : null}
      </summary>
      {children}
    </details>
  );
}
