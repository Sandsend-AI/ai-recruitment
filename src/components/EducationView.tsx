import { useCopy } from "@/content/CopyProvider";
import { BATCHES, hasBatch, LEVELS, mismatch, type Education } from "@/lib/education";
import { Select } from "./Select";
import { Note } from "./ui";

/** Short conclusion for tables: school level, then the batch of the major. */
export function EducationCell({ list }: { list?: Education[] }) {
  const e = useCopy().education;
  if (!list) return <span className="muted">{e.missing}</span>;
  if (!list.length) return <span className="muted">{e.none}</span>;
  return (
    <span className="edu">
      {list.slice(0, 2).map((x, i) => (
        <span key={i}>
          <b>{[...new Set([e.degrees[x.degree], e.levels[x.level]])].join(" ")}</b>
          {(x.mode === "topup" || x.mode === "part") && <span className="warn"> {e.modes[x.mode]}</span>}
          {hasBatch(x) && <span className={mismatch(x) ? "warn" : ""}> {e.majorIs(e.batches[x.batch])}</span>}
          <small>{[x.school, x.major].filter(Boolean).join(" ")}</small>
        </span>
      ))}
    </span>
  );
}

/** Full list with corrections. Not part of the score. */
export function EducationEditor({ list, onChange }: { list?: Education[]; onChange: (list: Education[]) => void }) {
  const t = useCopy();
  const e = t.education;
  const patch = (i: number, change: Partial<Education>) => onChange(list!.map((x, n) => (n === i ? { ...x, ...change, edited: true } : x)));
  return (
    <section>
      <div className="heading"><h2>{e.title}</h2>{Boolean(list?.length) && <Note>{e.note}</Note>}</div>
      {!list?.length ? <p className="muted">{list ? e.none : e.missing}</p> : (
        <>
          <ul className="edu-list">
            {list.map((x, i) => (
              <li key={i}>
                <p><b>{x.school}</b> {[x.major, e.degrees[x.degree], x.mode === "unknown" ? "" : e.modes[x.mode]].filter(Boolean).join(" · ")}</p>
                <div className="row">
                  <label>{e.school}<Select label={e.school} value={x.level} options={LEVELS.map((v) => [v, e.levels[v]])} onChange={(level) => patch(i, { level })} /></label>
                  {hasBatch(x) && <label>{e.major}<Select label={e.major} value={x.batch} options={BATCHES.map((v) => [v, e.batches[v]])} onChange={(batch) => patch(i, { batch })} /></label>}
                  {x.edited && <small>{e.edited}</small>}
                </div>
                {mismatch(x) && <p className="warn">{e.differs(e.levels[x.level], e.batches[x.batch])}</p>}
                {x.reason && !x.edited && <small>{x.reason}</small>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
