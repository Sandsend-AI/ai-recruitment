import { useEffect, useId, useRef, useState } from "react";

const ROW = 38; // Height of one option, used to decide whether the list fits below.
const MAX = 300;

/** Dropdown that looks the same on every system. A popover, so dialogs and scrolling areas never cut it off. */
export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const place = () => {
    const box = button.current!.getBoundingClientRect();
    const height = Math.min(options.length * ROW + 10, MAX);
    const above = box.bottom + 4 + height > innerHeight && box.top > height + 4;
    list.current!.dataset.above = String(above);
    Object.assign(list.current!.style, {
      left: `${Math.max(8, Math.min(box.left, innerWidth - box.width - 8))}px`, minWidth: `${box.width}px`,
      top: above ? "auto" : `${box.bottom + 4}px`, bottom: above ? `${innerHeight - box.top + 4}px` : "auto",
    });
  };
  // The list is fixed on screen, so it closes rather than drifting away from its button.
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (e.target !== list.current) list.current?.hidePopover(); };
    addEventListener("scroll", close, true);
    addEventListener("resize", close);
    return () => { removeEventListener("scroll", close, true); removeEventListener("resize", close); };
  }, [open]);

  const keys = (e: React.KeyboardEvent) => {
    const all = [...list.current!.children] as HTMLElement[];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: Math.min(at + 1, all.length - 1), ArrowUp: Math.max(at - 1, 0), Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); all[to].focus(); }
    if (e.key === "Tab") list.current!.hidePopover();
  };

  return (
    <>
      <button ref={button} type="button" className="select" popoverTarget={id} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-label={label}
        onKeyDown={(e) => { if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); list.current!.showPopover(); } }}>
        <span>{options.find(([v]) => v === value)?.[1]}</span>
        <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="m1 1 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
      <div ref={list} id={id} popover="auto" role="listbox" aria-label={label} className="options" onKeyDown={keys}
        onBeforeToggle={(e) => { if (e.newState === "open") place(); }}
        onToggle={(e) => { const now = e.newState === "open"; setOpen(now); if (now) list.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus(); }}>
        {options.map(([v, name]) => (
          <button key={v} type="button" role="option" tabIndex={-1} aria-selected={v === value} onClick={() => { list.current!.hidePopover(); if (v !== value) onChange(v); }}>{name}</button>
        ))}
      </div>
    </>
  );
}
