import type { CSSProperties } from "react";

/** A card's top edge in its team's colour, the same whether the position is filled, open or yours. */
export const teamEdge = (color: string | null): CSSProperties | undefined =>
  color ? { borderTopColor: color, borderTopWidth: 4, borderTopStyle: "solid" } : undefined;
