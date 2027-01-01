import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { salaryIn, salaryOut, type NumField, type State, type Verdict } from "@/lib/core";

export type Update = (fn: (draft: State) => void) => void;

export interface StepProps {
  state: State;
  update: Update;
  toast: (message: string) => void;
}

export const EASE = [0.16, 1, 0.3, 1] as const;
export const VERDICT_CLS: Record<Verdict, string> = { yes: "good", check: "warn", no: "bad" };

export function Tag({ cls = "", children }: { cls?: string; children: React.ReactNode }) {
  return <span className={`tag ${cls}`}>{children}</span>;
}

/** Remount with a new key to play the entrance again. */
export function Rise({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay, ease: EASE }}>
      {children}
    </motion.div>
  );
}

export function Scale({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="scale" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-pressed={n === value} className={n === value ? "on" : n < value ? "under" : ""} onClick={() => onChange(n)}>
          {n}
        </button>
      ))}
    </div>
  );
}

/** The single place that always says what to do next. */
export function GuideBar({ hint, progress, back, extra, label, onNext, busy }: {
  hint: string; progress: number; back?: { label: string; onClick: () => void }; extra?: React.ReactNode;
  label: string; onNext?: () => void; busy?: boolean;
}) {
  const t = useCopy();
  return (
    <div className="guide" role="region" aria-label={t.ui.next}>
      <div className="guide-track"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>
      <div className="guide-in">
        <div className="guide-hint"><span className="pulse" /><div><small>{t.ui.next}</small><b aria-live="polite">{hint}</b></div></div>
        <div className="guide-actions">
          {back && <button className="btn quiet" onClick={back.onClick}>{back.label}</button>}
          {extra}
          <button className="btn primary big-btn" disabled={busy} onClick={onNext}>{label}{!busy && <span aria-hidden="true">→</span>}</button>
        </div>
      </div>
    </div>
  );
}

function Counter({ to }: { to: number }) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (reduce) { setV(to); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / 1200));
      setV(Math.round(to * (1 - (1 - p) ** 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, reduce]);
  return <>{v}</>;
}

export function Ring({ value, size, tone = "" }: { value: number | null; size: number; tone?: string }) {
  return (
    <div className={`score-ring ${tone}`} style={{ width: size, height: size }} role="img" aria-label={value === null ? "—" : `${value} / 100`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" />
        {value !== null && (
          <motion.circle className="arc" cx="50" cy="50" r="44" initial={{ pathLength: 0 }} animate={{ pathLength: value / 100 }} transition={{ duration: 1.3, ease: EASE }} />
        )}
      </svg>
      <span aria-hidden="true" style={{ fontSize: size * 0.32 }}>{value === null ? "—" : <Counter to={value} />}</span>
    </div>
  );
}

/** Edits a stored number in the unit the current language uses. */
export function NumInput({ field, value, onChange, onKeyDown }: { field: NumField; value: number | ""; onChange: (v: number | "") => void; onKeyDown?: React.KeyboardEventHandler }) {
  const t = useCopy();
  const money = field === "budget";
  return (
    <input className="large" type="number" inputMode="decimal" min={0} step={money ? t.salary.step : 1} placeholder={money ? t.salary.example : undefined}
      value={value !== "" && money ? salaryOut(value, t) : value} onKeyDown={onKeyDown}
      onChange={(e) => {
        const v = e.target.value === "" ? "" : Math.max(0, Number(e.target.value));
        onChange(v !== "" && money ? salaryIn(v, t) : v);
      }} />
  );
}
