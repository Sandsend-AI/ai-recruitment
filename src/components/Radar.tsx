import { motion } from "motion/react";
import { useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { DIMS, ROLES, type Analysis, type RoleId, type Standard, type State } from "@/lib/core";
import { EASE } from "./ui";

const R = 112;
const point = (i: number, v: number): [number, number] => {
  const angle = (i / DIMS.length) * Math.PI * 2 - Math.PI / 2;
  return [Math.cos(angle) * R * v, Math.sin(angle) * R * v];
};
const polygon = (values: number[]) => values.map((v, i) => point(i, v).map((n) => n.toFixed(1)).join(",")).join(" ");

/** Candidate scores (0-4) against how much one side values each ability (1-5), both scaled to 0-1. */
export function Radar({ state, std, analysis }: { state: State; std: Standard; analysis: Analysis }) {
  const t = useCopy();
  const m = t.match;
  const [who, setWho] = useState<RoleId | "std">("std");
  const weights = who === "std" ? std.weights : state.forms[who].weights;
  const scores = DIMS.map((d) => analysis.dims[d.id].score);

  return (
    <section className="panel radar">
      <div><h2>{m.radar}</h2><p className="note">{m.radarHint}</p></div>
      <div className="seg" role="group" aria-label={m.radar}>
        {(["std", ...ROLES.map((r) => r.id)] as const).map((id) => (
          <button key={id} aria-pressed={who === id} className={who === id ? "on" : ""} onClick={() => setWho(id)}>{id === "std" ? m.agreedStd : t.roles[id]}</button>
        ))}
      </div>
      <svg viewBox="-225 -150 450 300" role="img" aria-label={DIMS.map((d, i) => `${t.dims[d.id].name}: ${scores[i] ?? m.unknown}`).join(", ")}>
        {[0.25, 0.5, 0.75, 1].map((v) => <polygon key={v} className="grid-line" points={polygon(DIMS.map(() => v))} />)}
        {DIMS.map((d, i) => { const [x, y] = point(i, 1); return <line key={d.id} className="grid-line" x2={x} y2={y} />; })}
        <motion.polygon className="want" initial={false} animate={{ points: polygon(DIMS.map((d) => (weights[d.id] - 1) / 4)) }} transition={{ duration: 0.6, ease: EASE }} />
        <motion.polygon className="have" points={polygon(scores.map((s) => (s ?? 0) / 4))} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ transformBox: "view-box", transformOrigin: "225px 150px" }} transition={{ duration: 1, ease: EASE }} />
        {DIMS.map((d, i) => {
          const [x, y] = point(i, 1.13);
          const s = scores[i];
          const [dx, dy] = point(i, (s ?? 0) / 4);
          return (
            <g key={d.id}>
              {s !== null && <circle className="dot" cx={dx} cy={dy} r="3" />}
              <text x={x} y={y + 4} textAnchor={Math.abs(x) < 5 ? "middle" : x > 0 ? "start" : "end"} className={s === null ? "faint" : ""}>{t.dims[d.id].name}</text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}
