import { useEffect, useRef, useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { useSlide } from "./useSlide";

export interface SortRow { id: string; name: string; detail?: React.ReactNode; control?: React.ReactNode }
interface Drag { id: string; from: number; to: number; dy: number; height: number }

/**
 * Drag to rank, with up/down buttons for keyboards. Rows keep their place in the DOM while
 * dragging and only shift with transforms; the new order is committed on release.
 */
export function SortList({ rows, onChange, onRemove }: { rows: SortRow[]; onChange: (ids: string[]) => void; onRemove: (id: string) => void }) {
  const t = useCopy();
  const list = useRef<HTMLOListElement>(null);
  const snap = useSlide(list);
  const start = useRef({ y: 0, tops: [] as number[] });
  const [drag, setDrag] = useState<Drag | null>(null);
  const [said, setSaid] = useState("");
  const focus = useRef<{ id: string; dir: "up" | "down" } | null>(null);

  const move = (id: string, to: number) => {
    const next = rows.map((x) => x.id).filter((x) => x !== id);
    next.splice(to, 0, id);
    snap();
    onChange(next);
    setSaid(t.sort.moved(rows.find((x) => x.id === id)!.name, to + 1));
  };
  // Moving a row in the DOM drops focus, so put it back on the button that was pressed.
  useEffect(() => {
    const f = focus.current;
    if (!f) return;
    focus.current = null;
    const row = list.current?.querySelector(`[data-id="${f.id}"]`);
    const button = row?.querySelector<HTMLButtonElement>(`[data-dir="${f.dir}"]`);
    (button?.disabled ? row?.querySelector<HTMLButtonElement>("button:not(:disabled)") : button)?.focus();
  }, [rows]);

  const down = (e: React.PointerEvent<HTMLLIElement>, id: string, from: number) => {
    const target = e.target as HTMLElement;
    if (e.button !== 0 || target.closest("button, .options")) return;
    // On touch screens only the handle drags, so the page can still be scrolled.
    if (e.pointerType !== "mouse" && !target.closest(".grip")) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const boxes = [...list.current!.children].map((x) => x.getBoundingClientRect());
    start.current = { y: e.clientY, tops: boxes.map((r) => r.top + r.height / 2) };
    setDrag({ id, from, to: from, dy: 0, height: boxes[from].height });
  };
  const moveTo = (e: React.PointerEvent) => {
    if (!drag) return;
    const dy = e.clientY - start.current.y;
    const middle = start.current.tops[drag.from] + dy;
    const to = start.current.tops.reduce((best, y, i, all) => (Math.abs(y - middle) < Math.abs(all[best] - middle) ? i : best), 0);
    setDrag({ ...drag, dy, to });
  };
  const drop = () => { if (drag && drag.to !== drag.from) move(drag.id, drag.to); setDrag(null); };

  const offset = (i: number) => {
    if (!drag) return undefined;
    if (i === drag.from) return `translateY(${drag.dy}px)`;
    if (drag.from < i && i <= drag.to) return `translateY(${-drag.height}px)`;
    if (drag.to <= i && i < drag.from) return `translateY(${drag.height}px)`;
    return undefined;
  };
  const step = (id: string, i: number, dir: "up" | "down") => { focus.current = { id, dir }; move(id, i + (dir === "up" ? -1 : 1)); };

  return (
    <>
      <ol className={`sort ${drag ? "dragging" : ""}`} ref={list}>
        {rows.map(({ id, name, detail, control }, i) => (
          <li key={id} data-id={id} className={drag?.id === id ? "held" : ""} style={{ transform: offset(i) }}
            onPointerDown={(e) => down(e, id, i)} onPointerMove={moveTo} onPointerUp={drop} onPointerCancel={() => setDrag(null)}>
            <span className="grip" aria-hidden="true"><svg width="10" height="16" viewBox="0 0 10 16"><path d="M2 2h.01M8 2h.01M2 8h.01M8 8h.01M2 14h.01M8 14h.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></span>
            <span className="rank">{i + 1}</span>
            <span className="sort-name"><b>{name}</b>{detail && <small>{detail}</small>}</span>
            {control}
            {(["up", "down"] as const).map((dir) => (
              <button key={dir} type="button" className="icon" data-dir={dir} disabled={dir === "up" ? i === 0 : i === rows.length - 1} aria-label={t.sort[dir](name)} onClick={() => step(id, i, dir)}>{dir === "up" ? "↑" : "↓"}</button>
            ))}
            <button type="button" className="icon" aria-label={t.form.remove(name)} title={t.ui.remove} onClick={() => { snap(); onRemove(id); }}>×</button>
          </li>
        ))}
      </ol>
      <span className="sr-only" role="status">{said}</span>
    </>
  );
}
