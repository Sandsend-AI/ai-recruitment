import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";

/**
 * Items slide to their new place instead of jumping, and new ones fade in. Children need a `data-id`.
 * Call the returned function right before a change, while the old positions are still on screen.
 */
export function useSlide(list: RefObject<HTMLElement | null>) {
  const before = useRef<Map<string, DOMRect> | null>(null);
  const known = useRef<Set<string> | null>(null);
  const items = useCallback(() => [...(list.current?.children ?? [])] as HTMLElement[], [list]);

  useLayoutEffect(() => {
    const old = before.current;
    const seen = known.current;
    const now = items();
    before.current = null;
    known.current = new Set(now.map((x) => x.dataset.id!));
    if (!seen || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const play = (el: HTMLElement, from: Keyframe) => { el.animate([from, {}], { id: "slide", duration: 240, easing: "ease-out" }); };
    if (old) for (const el of now) for (const a of el.getAnimations()) if (a.id === "slide") a.cancel();
    for (const el of now) {
      const id = el.dataset.id!;
      const was = old?.get(id);
      if (!seen.has(id)) play(el, { opacity: 0, translate: "0 10px" });
      else if (was) {
        const box = el.getBoundingClientRect();
        const x = was.left - box.left; const y = was.top - box.top;
        if (Math.abs(x) > 1 || Math.abs(y) > 1) play(el, { translate: `${x}px ${y}px` });
      }
    }
  });

  return useCallback(() => { before.current = new Map(items().map((x) => [x.dataset.id!, x.getBoundingClientRect()])); }, [items]);
}
