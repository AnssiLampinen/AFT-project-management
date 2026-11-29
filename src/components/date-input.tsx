"use client";

import * as React from "react";
import { Popover } from "radix-ui";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { formatDate, todayIso } from "@/lib/dates";
import { addDays, addMonths, calendarWeeks, monthLabel, monthOf } from "@/lib/tasks/views";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const dayFmt = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Themed date picker that replaces `<input type="date">`. It submits YYYY-MM-DD under
 * `name` (empty when cleared) and follows the app's colours in light and dark mode.
 * Keyboard: arrows move by day/week, PageUp/PageDown by month, Home/End to the week's
 * start/end, Enter or Space picks, Escape closes.
 */
export function DateInput({
  id,
  name,
  defaultValue,
  required = false,
  min,
  max,
  className,
  placeholder = "Pick a date",
  "aria-describedby": describedBy,
}: {
  id?: string;
  name: string;
  defaultValue?: string | null;
  required?: boolean;
  min?: string;
  max?: string;
  className?: string;
  placeholder?: string;
  "aria-describedby"?: string;
}) {
  const initial = defaultValue ?? "";
  const [value, setValue] = React.useState(initial);
  const [open, setOpen] = React.useState(false);
  const today = todayIso();
  const [month, setMonth] = React.useState(monthOf(initial || today));
  const [focused, setFocused] = React.useState(initial || today);
  const hidden = React.useRef<HTMLInputElement>(null);
  const grid = React.useRef<HTMLDivElement>(null);

  // Form resets (e.g. after a successful add) go back to the starting value.
  React.useEffect(() => {
    const form = hidden.current?.form;
    if (!form) return;
    const onReset = () => setValue(initial);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [initial]);

  const allowed = (d: string) => (!min || d >= min) && (!max || d <= max);

  const pick = (d: string) => {
    if (!allowed(d)) return;
    setValue(d);
    setOpen(false);
    // Let listeners such as auto-applying filter forms see the change.
    queueMicrotask(() => hidden.current?.dispatchEvent(new Event("change", { bubbles: true })));
  };

  const moveFocus = (d: string) => {
    setFocused(d);
    setMonth(monthOf(d));
    requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>(`[data-day="${d}"]`)?.focus());
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const steps: Record<string, () => string> = {
      ArrowLeft: () => addDays(focused, -1),
      ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7),
      ArrowDown: () => addDays(focused, 7),
      PageUp: () => addDays(focused, -daysInPrevMonth(focused)),
      PageDown: () => addDays(focused, daysInMonth(focused)),
      Home: () => addDays(focused, -weekdayIndex(focused)),
      End: () => addDays(focused, 6 - weekdayIndex(focused)),
    };
    const step = steps[e.key];
    if (step) {
      e.preventDefault();
      moveFocus(step());
    }
  };

  return (
    <div className={cn("relative flex w-full min-w-0", className)}>
      <input ref={hidden} type="hidden" name={name} value={value} />
      <Popover.Root
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (o) {
            const start = value || today;
            setFocused(start);
            setMonth(monthOf(start));
          }
        }}
      >
        <Popover.Trigger asChild>
          <button
            type="button"
            id={id}
            aria-describedby={describedBy}
            aria-haspopup="dialog"
            className={cn(
              "flex h-8 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-transparent px-2.5 text-left text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30",
              !required && value && "pr-8",
            )}
          >
            <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span className={cn("truncate tabular-nums", !value && "text-muted-foreground")}>
              {value ? formatDate(value) : placeholder}
            </span>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={8}
            aria-label="Choose date"
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focused}"]`)?.focus();
            }}
            className="z-50 w-72 rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMonth(addMonths(month, -1))}
                aria-label="Previous month"
                className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
              </button>
              <p aria-live="polite" className="text-sm font-semibold">
                {monthLabel(month)}
              </p>
              <button
                type="button"
                onClick={() => setMonth(addMonths(month, 1))}
                aria-label="Next month"
                className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            </div>
            <div ref={grid} role="grid" aria-label={monthLabel(month)} onKeyDown={onKeyDown} className="space-y-1">
              <div role="row" className="grid grid-cols-7 text-center text-xs text-muted-foreground">
                {WEEKDAYS.map((d) => (
                  <span key={d} role="columnheader" className="py-1">
                    {d}
                  </span>
                ))}
              </div>
              {calendarWeeks(month).map((week) => (
                <div key={week[0]} role="row" className="grid grid-cols-7 gap-0.5">
                  {week.map((d) => {
                    const outside = monthOf(d) !== month;
                    const selected = d === value;
                    const disabled = !allowed(d);
                    return (
                      <span key={d} role="gridcell" aria-selected={selected}>
                        <button
                          type="button"
                          data-day={d}
                          tabIndex={d === focused ? 0 : -1}
                          disabled={disabled}
                          aria-label={dayFmt.format(new Date(`${d}T00:00:00Z`))}
                          aria-current={d === today ? "date" : undefined}
                          onClick={() => pick(d)}
                          onFocus={() => setFocused(d)}
                          className={cn(
                            "flex h-9 w-full items-center justify-center rounded-md text-sm tabular-nums outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-30",
                            outside && "text-muted-foreground/60",
                            d === today && !selected && "font-semibold text-primary ring-1 ring-primary/40 ring-inset",
                            selected && "bg-primary font-semibold text-primary-foreground hover:bg-primary/90",
                          )}
                        >
                          {Number(d.slice(8))}
                        </button>
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between border-t pt-2">
              <button
                type="button"
                onClick={() => pick(today)}
                disabled={!allowed(today)}
                className="rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-40"
              >
                Today
              </button>
              {!required && value ? (
                <button
                  type="button"
                  onClick={() => pick("")}
                  className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {!required && value ? (
        <button
          type="button"
          onClick={() => {
            setValue("");
            queueMicrotask(() => hidden.current?.dispatchEvent(new Event("change", { bubbles: true })));
          }}
          aria-label="Clear date"
          className="absolute top-1/2 right-1 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

const weekdayIndex = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
const daysInMonth = (d: string) => new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)), 0)).getUTCDate();
const daysInPrevMonth = (d: string) => new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, 0)).getUTCDate();
