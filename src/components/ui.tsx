import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { salaryIn, salaryOut, type NumField, type State, bandOf } from "@/lib/core";

export type Update = (fn: (draft: State) => void) => void;

export interface StepProps {
  state: State;
  update: Update;
  toast: (message: string) => void;
}

// ---------------------------------------------------------------- Confirm dialog

interface Question { text: string; action: string }
const ConfirmContext = createContext<(q: Question) => Promise<boolean>>(async () => false);
/** Resolves to true only when the action button is pressed. */
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [asked, setAsked] = useState<(Question & { done: (ok: boolean) => void }) | null>(null);
  const ask = useCallback((q: Question) => new Promise<boolean>((resolve) => {
    setAsked({ ...q, done: (ok) => { setAsked(null); resolve(ok); } });
  }), []);
  return (
    <ConfirmContext value={ask}>
      {children}
      {asked && <ConfirmDialog {...asked} />}
    </ConfirmContext>
  );
}

function ConfirmDialog({ text, action, done }: Question & { done: (ok: boolean) => void }) {
  const t = useCopy();
  const dialog = useModal();
  return (
    <dialog ref={dialog} className="confirm" role="alertdialog" aria-labelledby="confirm-text" onCancel={(e) => { e.preventDefault(); done(false); }}>
      <p id="confirm-text">{text}</p>
      {/* Cancel comes first so the dialog focuses it. */}
      <div className="row end">
        <button className="btn" onClick={() => done(false)}>{t.ui.cancel}</button>
        <button className="btn primary" onClick={() => done(true)}>{action}</button>
      </div>
    </dialog>
  );
}

/** Opens a <dialog> as a modal for as long as it is mounted. */
export function useModal() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return ref;
}

// ---------------------------------------------------------------- Small pieces

export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T | null; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([id, name]) => <button key={id} type="button" aria-pressed={value === id} className={`t-${id}`} onClick={() => onChange(id)}>{name}</button>)}
    </div>
  );
}

/** The sand runs down, then the glass turns over. Only transforms, so it stays light on slow computers. */
export function Hourglass() {
  return (
    <svg className="hourglass" viewBox="0 0 24 24" aria-hidden="true">
      <path className="sand-top" d="M7 3.5h10l-5 8z" /><path className="sand-low" d="M12 12.5 17 20.5H7z" />
      <path className="glass" d="M5 2.5h14M5 21.5h14M6.5 2.5v3.2c0 2.8 4.3 4.3 4.3 6.3s-4.3 3.5-4.3 6.3v3.2M17.5 2.5v3.2c0 2.8-4.3 4.3-4.3 6.3s4.3 3.5 4.3 6.3v3.2" />
    </svg>
  );
}

/** Background information behind an exclamation mark. Opens on hover, tap or keyboard focus. */
export function Note({ children }: { children: string }) {
  const t = useCopy();
  const id = useId();
  return <span className="note"><button type="button" aria-label={t.ui.note} aria-describedby={id}>!</button><span id={id} role="tooltip">{children}</span></span>;
}

/** One finding: a tag to scan, a short text, and the words from the resume one click away. Bad news starts open. */
export function Line({ tag, tone = "", quote, children }: { tag: React.ReactNode; tone?: string; quote?: string; children: React.ReactNode }) {
  const m = useCopy().match;
  const row = <><b className={tone}>{tag}</b><span>{children}</span></>;
  return (
    <li>
      {quote ? <details open={tone === "bad"}><summary>{row}<small><span>{m.showQuote}</span><span>{m.hide}</span></small></summary><blockquote>{quote}</blockquote></details> : <div>{row}</div>}
    </li>
  );
}

const BAND_CLS = { high: "good", mid: "warn", low: "bad" };
/** The score inside a ring that is filled to the same share. */
export function Score({ value }: { value: number | null }) {
  const band = bandOf(value);
  return <b className={`score ${band ? BAND_CLS[band] : "muted"}`}>
    <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" />{Boolean(value) && <circle className="arc" cx="24" cy="24" r="21" pathLength={100} strokeDasharray={`${value} 100`} />}</svg>
    <span>{value ?? "—"}</span>
  </b>;
}

/** The result in one line: how many hard requirements are met. */
export function Hard({ passed, hard }: { passed: number; hard: number }) {
  return <span className={`hard ${hard > 0 && passed === hard ? "good" : ""}`}>{useCopy().match.hardOf(passed, hard)}</span>;
}

/** Fixed at the bottom: where HR is and what to do here, then the one way forward. */
export function ActionBar({ step, back, hint, extra, label, onNext, disabled, busy }: {
  step?: number; back?: { label: string; onClick: () => void }; hint?: string; extra?: React.ReactNode; label: string; onNext?: () => void; disabled?: boolean; busy?: boolean;
}) {
  const t = useCopy();
  return (
    <div className="bar">
      <div className="bar-in">
        {back && <button className="btn quiet" onClick={back.onClick}>{back.label}</button>}
        <p className="bar-hint" aria-live="polite">{step && <b>{t.ui.step(step)}</b>}{hint && <span>{hint}</span>}</p>
        {extra}
        <button className="btn primary" disabled={disabled || busy} onClick={onNext}>{busy && <Hourglass />}{label}</button>
      </div>
    </div>
  );
}

/** Edits a stored number in the unit the current language uses. */
export function NumInput({ field, value, onChange }: { field: NumField; value: number | ""; onChange: (v: number | "") => void }) {
  const t = useCopy();
  const money = field === "budget";
  return (
    <input type="number" inputMode="decimal" min={0} step={money ? t.salary.step : 1} placeholder={money ? t.salary.example : undefined}
      value={value !== "" && money ? salaryOut(value, t) : value}
      onChange={(e) => {
        const v = e.target.value === "" ? "" : Math.max(0, Number(e.target.value));
        onChange(v !== "" && money ? salaryIn(v, t) : v);
      }} />
  );
}
