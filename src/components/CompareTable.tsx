import { useState } from "react";
import type { Copy } from "@/content";
import { useCopy } from "@/content/CopyProvider";
import { normalize, type CompareColumn, type NeedType, type Status } from "@/lib/core";
import { EducationCell } from "./EducationView";
import { RiskCell } from "./ProfileView";
import { Hard, Score } from "./ui";

export const PICK_MAX = 6;

/** Wording and tone for one requirement; "yes" on a deal-breaker is bad news. */
export function statusText(type: NeedType, s: Status, { match: m }: Copy): [string, string] {
  if (type === "veto") return s === "yes" ? [m.hit, "bad"] : s === "no" ? [m.notHit, "good"] : [m.notSeen, "muted"];
  return s === "yes" ? [m.yes, "good"] : s === "no" ? [m.no, type === "must" ? "bad" : "warn"] : [m.unknown, "muted"];
}

export function DimScore({ value }: { value: number | null }) {
  const m = useCopy().match;
  if (value === null) return <span className="muted">{m.unknown}</span>;
  return <span className="pips" role="img" aria-label={m.outOf(value)}>{[1, 2, 3, 4].map((n) => <i key={n} className={n <= value ? "on" : ""} />)}<b>{value}</b></span>;
}

/** Candidates as columns, used for the current job and for history. */
export function CompareTable({ columns, warning, onBack, onOpen }: { columns: CompareColumn[]; warning?: string; onBack: () => void; onOpen?: (id: string) => void }) {
  const t = useCopy();
  const c = t.compare;
  const [diff, setDiff] = useState(false);

  // History can hold different standards, so rows are matched by wording.
  const texts = new Map(columns.flatMap((x) => x.reqs.map((r): [string, typeof r] => [normalize(r.text), r])));
  const differs = (values: unknown[]) => !diff || new Set(values).size > 1;
  const reqRows = [...texts].map(([key, r]) => ({ key, r, cells: columns.map((x) => x.reqs.find((q) => normalize(q.text) === key)) }))
    .filter((row) => differs(row.cells.map((q) => q && `${q.type} ${q.status}`)));
  const dimRows = [...new Set(columns.flatMap((x) => x.order))].filter((id) => differs(columns.map((x) => x.dims[id])));

  return (
    <>
      <div className="row between">
        <h1>{c.title}</h1>
        <div className="row">
          <label className="tick"><input type="checkbox" checked={diff} onChange={(e) => setDiff(e.target.checked)} />{c.diff}</label>
          <button className="btn" onClick={onBack}>{c.back}</button>
        </div>
      </div>
      {warning && <p className="warn" role="note">{warning}</p>}
      <div className="table-wrap tall">
        <table className="compare" style={{ minWidth: 200 + columns.length * 165 }}>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">{c.item}</span></th>
              {columns.map((x) => (
                <th key={x.id} scope="col">
                  <b>{x.name}</b>
                  {x.note && <small>{x.note}</small>}
                  <span className="row"><Score value={x.value} /><Hard {...x} /></span>
                  {onOpen && <button className="btn" aria-label={`${t.match.view} ${x.name}`} onClick={() => onOpen(x.id)}>{t.match.view}</button>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr><th scope="row">{t.risk.title}</th>{columns.map((x) => <td key={x.id}><RiskCell risks={x.risks} /></td>)}</tr>
            <tr><th scope="row">{t.profile.years}</th>{columns.map((x) => <td key={x.id} className={x.profile?.years ? "" : "muted"}>{!x.profile ? t.education.missing : x.profile.years === null ? t.match.unknown : t.profile.yearsText(x.profile.years)}</td>)}</tr>
            <tr><th scope="row">{t.education.title}</th>{columns.map((x) => <td key={x.id}><EducationCell list={x.education} /></td>)}</tr>
            {reqRows.length > 0 && <tr className="group"><th scope="rowgroup">{c.reqs}</th><td colSpan={columns.length} /></tr>}
            {reqRows.map(({ key, r, cells }) => (
              <tr key={key}>
                <th scope="row">{r.text}<small>{t.types[r.type]}</small></th>
                {cells.map((q, i) => {
                  if (!q) return <td key={columns[i].id} className="muted">{c.none}</td>;
                  const [text, cls] = statusText(q.type, q.status, t);
                  return <td key={columns[i].id} className={cls}>{text}</td>;
                })}
              </tr>
            ))}
            {dimRows.length > 0 && <tr className="group"><th scope="rowgroup">{c.dims}</th><td colSpan={columns.length} /></tr>}
            {dimRows.map((id) => (
              <tr key={id}><th scope="row">{t.dims[id].name}</th>{columns.map((x) => <td key={x.id}><DimScore value={x.dims[id]} /></td>)}</tr>
            ))}
          </tbody>
        </table>
        {!reqRows.length && !dimRows.length && <p className="muted">{c.same}</p>}
      </div>
    </>
  );
}
