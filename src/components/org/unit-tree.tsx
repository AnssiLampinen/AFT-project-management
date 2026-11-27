import { ChevronRight } from "lucide-react";
import type { UnitNode } from "@/lib/org/tree";
import { PositionRow } from "./position-row";

/** Collapsible unit tree. Uses <details>, so it works without client JS. */
export function UnitTree({ nodes, depth = 0 }: { nodes: UnitNode[]; depth?: number }) {
  return (
    <ul className={depth === 0 ? "space-y-4" : "mt-3 space-y-3 border-l pl-3 sm:pl-4"}>
      {nodes.map((node) => (
        <li key={node.unit.id} id={`unit-${node.unit.slug}`} className="scroll-mt-20">
          <details open className="group">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md py-1 [&::-webkit-details-marker]:hidden">
              <ChevronRight
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
              />
              {node.unit.color ? (
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: node.unit.color }}
                />
              ) : null}
              <span className={depth === 0 ? "text-lg font-semibold" : "font-semibold"}>
                {node.unit.name}
              </span>
              {node.openCount > 0 ? (
                <span className="text-xs text-primary tabular-nums">{node.openCount} open</span>
              ) : null}
            </summary>
            {node.unit.description ? (
              <p className="mt-1 pl-6 text-sm text-muted-foreground">{node.unit.description}</p>
            ) : null}
            {node.positions.length ? (
              <ul className="mt-2 space-y-2 pl-6">
                {node.positions.map((p) => (
                  <PositionRow key={p.position.id} node={p} />
                ))}
              </ul>
            ) : null}
            {node.children.length ? (
              <div className="pl-2">
                <UnitTree nodes={node.children} depth={depth + 1} />
              </div>
            ) : null}
          </details>
        </li>
      ))}
    </ul>
  );
}
