"use client";

import * as React from "react";
import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import { Ellipsis } from "lucide-react";
import { deletePosition, deleteTeam, endAssignment } from "@/app/(app)/admin/actions";
import { addMemberPosition } from "@/app/(app)/org/actions";
import type { ActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";

export type CardMenuItem =
  | { kind: "link"; label: string; href: string }
  | {
      kind: "action";
      label: string;
      action: "endAssignment" | "deletePosition" | "deleteTeam" | "addMemberPosition";
      id: string;
      /** Ask first (destructive actions). */
      confirm?: string;
      destructive?: boolean;
    }
  | { kind: "separator" };

const idle: ActionState = { status: "idle" };
const run: Record<Extract<CardMenuItem, { kind: "action" }>["action"], (id: string) => Promise<ActionState>> = {
  endAssignment: (id) => endAssignment(id, idle, new FormData()),
  deletePosition,
  deleteTeam,
  addMemberPosition,
};

const itemClass =
  "flex cursor-default items-center rounded-md px-2 py-1.5 text-sm outline-none select-none data-[highlighted]:bg-muted data-[disabled]:opacity-50";

/** The ⋯ menu in a card's top-right corner (org managers, tree view). Shows on hover or focus. */
export function CardMenu({ label, items }: { label: string; items: CardMenuItem[] }) {
  const [pending, start] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  const onAction = (item: Extract<CardMenuItem, { kind: "action" }>) => {
    if (item.confirm && !window.confirm(item.confirm)) return;
    setError(null);
    start(async () => {
      const result = await run[item.action](item.id);
      if (result.status === "error") setError(result.message ?? "Something went wrong.");
    });
  };

  return (
    <>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger
          aria-label={`Actions for ${label}`}
          disabled={pending}
          className={cn(
            "absolute top-1 right-1 z-20 flex size-7 items-center justify-center rounded-md bg-background/90 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100",
            pending && "opacity-100",
          )}
        >
          <Ellipsis aria-hidden="true" className="size-4" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={4}
            className="z-50 min-w-48 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
          >
            {items.map((item, i) =>
              item.kind === "separator" ? (
                <DropdownMenu.Separator key={i} className="my-1 h-px bg-border" />
              ) : item.kind === "link" ? (
                <DropdownMenu.Item key={i} asChild className={itemClass}>
                  <Link href={item.href}>{item.label}</Link>
                </DropdownMenu.Item>
              ) : (
                <DropdownMenu.Item
                  key={i}
                  onSelect={() => onAction(item)}
                  className={cn(itemClass, item.destructive && "text-destructive data-[highlighted]:bg-destructive/10")}
                >
                  {item.label}
                </DropdownMenu.Item>
              ),
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {error ? (
        <p
          role="alert"
          className="absolute inset-x-1 top-full z-20 mt-1 rounded-md border border-destructive/40 bg-background p-1.5 text-left text-xs text-destructive shadow-sm"
        >
          {error}{" "}
          <button type="button" onClick={() => setError(null)} className="underline underline-offset-2">
            Close
          </button>
        </p>
      ) : null}
    </>
  );
}
