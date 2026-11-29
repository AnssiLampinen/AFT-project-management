"use client";

import * as React from "react";
import { Crosshair, Maximize, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

const MIN = 0.15;
const MAX = 2.5;
const clamp = (s: number) => Math.min(MAX, Math.max(MIN, s));

type View = { x: number; y: number; s: number };

/**
 * A viewport you can drag to move around and zoom with the wheel, a pinch or the buttons.
 * Opens fitted to the content. "Find me" centres the element marked `data-me`.
 */
export function PanZoom({ children, label, hasMe }: { children: React.ReactNode; label: string; hasMe: boolean }) {
  const viewport = React.useRef<HTMLDivElement>(null);
  const content = React.useRef<HTMLDivElement>(null);
  // Null until the first fit, so the content doesn't flash at the wrong size.
  const [view, setViewState] = React.useState<View | null>(null);
  const setView = React.useCallback(
    (next: View | ((v: View) => View)) =>
      setViewState((v) => (typeof next === "function" ? next(v ?? { x: 0, y: 0, s: 1 }) : next)),
    [],
  );
  const pointers = React.useRef(new Map<number, { x: number; y: number }>());
  const gesture = React.useRef<{ dist: number; moved: number } | null>(null);

  // Zoom by `factor` keeping the viewport point (px, py) still.
  const zoomAt = React.useCallback(
    (factor: number, px: number, py: number) => {
      setView((v) => {
        const s = clamp(v.s * factor);
        const k = s / v.s;
        return { s, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
      });
    },
    [setView],
  );

  const fit = React.useCallback(() => {
    const vp = viewport.current;
    const c = content.current;
    if (!vp || !c) return;
    const pad = 24;
    const w = c.offsetWidth;
    const h = c.offsetHeight;
    const s = clamp(Math.min(1, (vp.clientWidth - pad * 2) / w, (vp.clientHeight - pad * 2) / h));
    setView({ s, x: (vp.clientWidth - w * s) / 2, y: pad });
  }, [setView]);

  const findMe = React.useCallback(() => {
    const vp = viewport.current;
    const c = content.current;
    const me = c?.querySelector<HTMLElement>("[data-me]");
    if (!vp || !c || !me) return;
    // Position of the card inside the unscaled content.
    let x = 0;
    let y = 0;
    for (let el: HTMLElement | null = me; el && el !== c; el = el.offsetParent as HTMLElement | null) {
      x += el.offsetLeft;
      y += el.offsetTop;
    }
    const s = 1;
    setView({ s, x: vp.clientWidth / 2 - (x + me.offsetWidth / 2) * s, y: vp.clientHeight / 2 - (y + me.offsetHeight / 2) * s });
  }, [setView]);

  React.useLayoutEffect(fit, [fit]);

  // Wheel zoom needs a non-passive listener so the page doesn't scroll.
  React.useEffect(() => {
    const vp = viewport.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    vp.addEventListener("wheel", onWheel, { passive: false });
    return () => vp.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) gesture.current = { dist: 0, moved: 0 };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y), moved: gesture.current?.moved ?? 0 };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !gesture.current) return;
    // Capture only once the pointer really moves, so plain clicks on links still work.
    if (!viewport.current?.hasPointerCapture(e.pointerId) && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) > 3) {
      viewport.current?.setPointerCapture(e.pointerId);
    }
    const next = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, next);
    const g = gesture.current;
    if (pointers.current.size === 1) {
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      g.moved += Math.abs(dx) + Math.abs(dy);
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const r = viewport.current!.getBoundingClientRect();
      if (g.dist > 0) zoomAt(dist / g.dist, (a!.x + b!.x) / 2 - r.left, (a!.y + b!.y) / 2 - r.top);
      g.dist = dist;
      g.moved += 10;
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 1 && gesture.current) gesture.current.dist = 0;
  };

  // After a drag, swallow the click so a link under the pointer doesn't open.
  const onClickCapture = (e: React.MouseEvent) => {
    if ((gesture.current?.moved ?? 0) > 6) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (pointers.current.size === 0) gesture.current = null;
  };

  const centre = () => {
    const vp = viewport.current!;
    return [vp.clientWidth / 2, vp.clientHeight / 2] as const;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = 60;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    if (moves[e.key]) {
      e.preventDefault();
      const [dx, dy] = moves[e.key]!;
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    } else if (e.key === "+" || e.key === "=") {
      zoomAt(1.25, ...centre());
    } else if (e.key === "-") {
      zoomAt(0.8, ...centre());
    }
  };

  return (
    <div className="relative">
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
        <Button type="button" variant="outline" size="icon" aria-label="Zoom in" onClick={() => zoomAt(1.25, ...centre())}>
          <Plus aria-hidden="true" />
        </Button>
        <Button type="button" variant="outline" size="icon" aria-label="Zoom out" onClick={() => zoomAt(0.8, ...centre())}>
          <Minus aria-hidden="true" />
        </Button>
        <Button type="button" variant="outline" size="icon" aria-label="Fit to screen" onClick={fit}>
          <Maximize aria-hidden="true" />
        </Button>
        {hasMe ? (
          <Button type="button" variant="outline" size="icon" aria-label="Find me" onClick={findMe}>
            <Crosshair aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      <div
        ref={viewport}
        role="region"
        aria-label={`${label}. Drag to move, scroll or pinch to zoom, arrow keys to move, plus and minus to zoom.`}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
        onKeyDown={onKeyDown}
        className="h-[calc(100dvh-13rem)] min-h-96 cursor-grab touch-none overflow-hidden rounded-xl border bg-muted/30 select-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:cursor-grabbing"
      >
        <div
          ref={content}
          className="w-max origin-top-left"
          style={{
            transform: view ? `translate(${view.x}px, ${view.y}px) scale(${view.s})` : undefined,
            visibility: view ? "visible" : "hidden",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
