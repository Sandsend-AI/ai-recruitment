import { Fragment, useEffect, useRef, useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { sameBasis, toColumn, type HistoryRecord } from "@/lib/core";
import { clearRecords, deleteRecord, listRecords } from "@/lib/history";
import { Points } from "./CandidateDialog";
import { CompareTable, PICK_MAX } from "./CompareTable";
import { EducationCell } from "./EducationView";
import { Select } from "./Select";
import { ActionBar, Hard, Score, useConfirm } from "./ui";

export function HistoryView({ toast }: { toast: (message: string) => void }) {
  const t = useCopy();
  const h = t.history;
  const m = t.match;
  const ask = useConfirm();
  const [records, setRecords] = useState<HistoryRecord[] | null>(null);
  const [job, setJob] = useState("");
  const [query, setQuery] = useState("");
  const [picks, setPicks] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  // A closed row stays until it has folded up.
  const [closingId, setClosingId] = useState<string | null>(null);
  const folding = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    listRecords().then(setRecords, (e) => { console.error(e); setRecords([]); toast(h.loadFailed); });
  }, [toast, h]);
  if (!records) return null;

  const toggle = (id: string) => {
    clearTimeout(folding.current);
    setClosingId(openId);
    setOpenId(openId === id ? null : id);
    folding.current = setTimeout(() => setClosingId(null), 280);
  };
  const jobs = [...new Set(records.map((r) => r.job))];
  const shown = records.filter((r) => (!job || r.job === job) && r.name.toLowerCase().includes(query.trim().toLowerCase()));
  // Hidden rows stay picked, so people can be compared across jobs.
  const picked = records.filter((r) => picks.includes(r.id));
  const time = (r: HistoryRecord) => new Date(r.time).toLocaleString(t.htmlLang, { dateStyle: "short", timeStyle: "short" });
  const attempt = async (action: Promise<unknown>, next: HistoryRecord[]) => {
    try { await action; setRecords(next); } catch (e) { toast((e as Error)?.message || h.loadFailed); }
  };
  const remove = async (r: HistoryRecord) => { if (await ask(t.ask.record(r.name))) await attempt(deleteRecord(r.id), records.filter((x) => x.id !== r.id)); };
  const clear = async () => { if (await ask(t.ask.history)) { await attempt(clearRecords(), []); setPicks([]); setJob(""); } };

  if (comparing && picked.length > 1) {
    return <div className="page"><CompareTable columns={picked.map((r) => toColumn(r, `${r.job} · ${time(r)}`))} warning={sameBasis(picked) ? undefined : t.compare.basis} onBack={() => setComparing(false)} /></div>;
  }
  return (
    <div className="page">
      <div className="row between"><h1>{h.title}</h1>{records.length > 0 && <button className="btn quiet" onClick={clear}>{h.clear}</button>}</div>
      {!records.length ? <p className="muted">{h.empty}</p> : (
        <>
          <div className="filters">
            <input type="search" aria-label={h.search} placeholder={h.search} value={query} onChange={(e) => setQuery(e.target.value)} />
            <Select label={h.job} value={job} options={[["", h.allJobs], ...jobs.map((x): [string, string] => [x, x])]} onChange={setJob} />
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col"><span className="sr-only">{m.cols.pick}</span></th><th scope="col">{m.cols.name}</th><th scope="col">{m.cols.education}</th><th scope="col">{m.cols.score}</th><th scope="col">{m.cols.verdict}</th><th scope="col">{h.job}</th><th scope="col">{h.time}</th><th scope="col" className="act">{m.cols.act}</th></tr></thead>
              <tbody>
                {shown.map((r) => {
                  const on = picks.includes(r.id);
                  const full = !on && picked.length >= PICK_MAX;
                  const opened = openId === r.id;
                  return (
                    <Fragment key={r.id}>
                      <tr className={on ? "on" : ""}>
                        <td><input type="checkbox" aria-label={m.pickOne(r.name)} title={full ? m.pickMax : undefined} checked={on} disabled={full} onChange={() => setPicks(on ? picks.filter((x) => x !== r.id) : [...picks, r.id])} /></td>
                        <th scope="row" className="name">{r.name}</th>
                        <td><EducationCell list={r.analysis.education} /></td>
                        <td><Score value={r.value} /></td>
                        <td><Hard {...toColumn(r)} /></td>
                        <td>{r.job}</td><td>{time(r)}</td>
                        <td className="act"><button className="btn" aria-expanded={opened} onClick={() => toggle(r.id)}>{opened ? m.hide : m.view}</button><button className="btn quiet" aria-label={h.deleteOne(r.name)} onClick={() => remove(r)}>{t.ui.remove}</button></td>
                      </tr>
                      {(opened || closingId === r.id) && (
                        <tr className="opened" inert={!opened}><td /><td colSpan={7}><div className="fold"><div><div>
                          <p>{r.analysis.summary}</p>
                          <div className="pair"><section><h2>{m.good}</h2><Points items={r.good} empty={m.noGood} /></section><section><h2>{m.bad}</h2><Points items={r.bad} empty={m.noBad} /></section></div>
                        </div></div></div></td></tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {!shown.length && <p className="muted">{h.noMatch}</p>}
          </div>
        </>
      )}
      {records.length > 1 && <ActionBar hint={picked.length > 1 ? undefined : m.pickHint} label={picked.length > 1 ? m.compareN(picked.length) : t.compare.title} disabled={picked.length < 2}
        extra={picked.length > 0 && <button className="btn quiet" onClick={() => setPicks([])}>{m.unpick}</button>} onNext={() => { setComparing(true); scrollTo(0, 0); }} />}
    </div>
  );
}
