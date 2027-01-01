import type { State, Verdict } from "@/lib/core";

export type Update = (fn: (draft: State) => void) => void;

export interface StepProps {
  state: State;
  update: Update;
  toast: (message: string) => void;
}

export const VERDICT: Record<Verdict, { text: string; cls: string }> = {
  yes: { text: "推荐", cls: "good" },
  check: { text: "待核实", cls: "warn" },
  no: { text: "不推荐", cls: "bad" },
};

export function Tag({ cls = "", children }: { cls?: string; children: React.ReactNode }) {
  return <span className={`tag ${cls}`}>{children}</span>;
}

export function Scale({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="scale" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-pressed={n === value} className={n === value ? "on" : ""} onClick={() => onChange(n)}>
          {n}
        </button>
      ))}
    </div>
  );
}

export const toNumber = (v: string): number | "" => (v === "" ? "" : Math.max(0, Number(v)));
