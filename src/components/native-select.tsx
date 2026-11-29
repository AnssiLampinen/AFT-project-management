"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Styled native <select>: works in plain forms without JS and is best on mobile.
 *
 * React only applies `defaultValue` to a select when it mounts, but forms bound to server
 * actions are reset after every submit. Without syncing, a reset would put the select back
 * to the value from page load (e.g. the old supplier), and the next save would send it.
 * So the options' default selection follows `defaultValue` whenever it changes.
 */
export function NativeSelect({ className, defaultValue, ref, ...props }: React.ComponentProps<"select">) {
  const inner = React.useRef<HTMLSelectElement | null>(null);
  const controlled = props.value !== undefined;

  React.useLayoutEffect(() => {
    const el = inner.current;
    if (!el || controlled || defaultValue === undefined || Array.isArray(defaultValue)) return;
    const wanted = String(defaultValue);
    for (const option of el.options) option.defaultSelected = option.value === wanted;
  }, [defaultValue, controlled]);

  return (
    <select
      ref={(el) => {
        inner.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      defaultValue={defaultValue}
      className={cn(
        "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-foreground text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 md:text-sm",
        className,
      )}
      {...props}
    />
  );
}
