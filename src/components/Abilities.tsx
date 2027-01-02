import { useCopy } from "@/content/CopyProvider";
import { DIMS, type Analysis, type Standard } from "@/lib/core";
import { DimScore } from "./CompareTable";
import { Line } from "./ui";

const MID = { x: 210, y: 158 };
const SIZE = 112;
const at = (i: number, n: number) => {
  const turn = (i / DIMS.length) * 2 * Math.PI;
  return { x: MID.x + Math.sin(turn) * (n / 4) * SIZE, y: MID.y - Math.cos(turn) * (n / 4) * SIZE };
};
const shape = (values: number[]) => values.map((n, i) => { const p = at(i, n); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(" ");

/** Long English names take two lines, split where the longer line is shortest. */
function wrap(name: string) {
  const words = name.split(" ");
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const width = (x: string[]) => Math.max(...x.map((s) => s.length));
  return cuts.length ? cuts.reduce((a, b) => (width(b) < width(a) ? b : a)) : [name];
}

/** All eight abilities, 0 to 4, against how much HR cares about each (the weights the score uses), then the evidence for the ones HR picked. */
export function Abilities({ dims, std }: { dims: Analysis["dims"]; std: Standard }) {
  const t = useCopy();
  const m = t.match;
  const wanted = DIMS.map((id) => (std.dims.includes(id) ? std.weights[id] - 1 : 0));
  const said = DIMS.map((id) => `${t.dims[id].name} ${dims[id].score === null ? m.unknown : m.outOf(dims[id].score!)}`).join(t.htmlLang === "en" ? ", " : "，");
  return (
    <>
      <h2>{m.radar}</h2>
      <p className="muted">{std.dims.length ? m.radarHint : m.radarPlain}</p>
      <svg className="radar" viewBox="0 0 420 316" role="img" aria-label={said}>
        {[1, 2, 3, 4].map((n) => <polygon key={n} className="grid-line" points={shape(DIMS.map(() => n))} />)}
        {DIMS.map((id, i) => { const p = at(i, 4); return <line key={id} className="grid-line" x1={MID.x} y1={MID.y} x2={p.x} y2={p.y} />; })}
        {std.dims.length > 0 && <polygon className="wanted" points={shape(wanted)} />}
        <g className="has">
          <polygon points={shape(DIMS.map((id) => dims[id].score ?? 0))} />
          {DIMS.map((id, i) => { const n = dims[id].score; if (n === null) return null; const p = at(i, n); return <circle key={id} cx={p.x} cy={p.y} r="4" />; })}
        </g>
        {DIMS.map((id, i) => {
          const p = at(i, 4.45);
          const side = Math.round(p.x - MID.x);
          const text = wrap(t.dims[id].name);
          // Above the top point the lines grow upwards, below the bottom one downwards, elsewhere around the middle.
          const first = i === 0 ? (1 - text.length) * 15 : i === DIMS.length / 2 ? 9 : 4.5 - (text.length - 1) * 7.5;
          return (
            <text key={id} className={dims[id].score === null ? "unseen" : ""} textAnchor={side > 1 ? "start" : side < -1 ? "end" : "middle"} y={p.y + first}>
              {text.map((line, k) => <tspan key={k} x={p.x} dy={k ? 15 : 0}>{line}</tspan>)}
            </text>
          );
        })}
      </svg>
      {std.dims.length > 0 && <ul className="lines">{std.dims.map((id) => <Line key={id} tag={<DimScore value={dims[id].score} />} quote={dims[id].quote}>{t.dims[id].name}</Line>)}</ul>}
    </>
  );
}
