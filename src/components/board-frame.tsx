import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Column layout for board views, with no sideways scrolling.
 * Phones stack the columns, tablets wrap them 2–3 per row, and from `lg` all columns sit side
 * by side. On wide screens the frame grows past the page's max width (up to 96rem) so
 * columns keep a usable width.
 */
export function BoardFrame({
  columns,
  className,
  children,
}: {
  /** Number of columns shown side by side from `lg`. */
  columns: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="lg:mx-[calc((100%_-_min(96rem,100vw_-_2rem))/2)]">
      <div
        style={{ "--board-cols": Math.max(1, columns) } as CSSProperties}
        className={cn(
          "grid items-start gap-3 lg:grid-cols-[repeat(var(--board-cols),minmax(0,1fr))]",
          columns >= 2 && "sm:grid-cols-2",
          columns >= 3 && "md:grid-cols-3",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
