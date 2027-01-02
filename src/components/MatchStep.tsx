import { useRef, useState } from "react";
import { demos, type Copy, type Demo } from "@/content";
import { useCopy } from "@/content/CopyProvider";
import { analysisMessages, bandOf, buildReport, cleanAnalysis, isStale, newId, termText, toColumn, toRecord, type Candidate, type Report, type Standard, type State, type Band } from "@/lib/core";
import { keepEdits, type Education } from "@/lib/education";
import { saveRecord, updateEducation } from "@/lib/history";
import { cleanName, findName } from "@/lib/name";
import { splitOrders } from "@/lib/profile";
import { chat, parseResume, type Settings } from "@/lib/services";
import { CandidateDialog, type Side } from "./CandidateDialog";
import { CompareTable, PICK_MAX } from "./CompareTable";
import { EducationCell } from "./EducationView";
import { RiskCell } from "./ProfileView";
import { ActionBar, Hard, Hourglass, Score, Seg, useConfirm, type StepProps } from "./ui";

interface Props extends StepProps {
  std: Standard;
  settings: Settings;
  busy: string[];
  setBusy: React.Dispatch<React.SetStateAction<string[]>>;
  onSettings: () => void;
  onBack: () => void;
}

/** Prewritten results are keyed by requirement text; the rest of the app uses ids. */
export const sampleRaw = ({ analysis }: Demo["candidates"][number], std: Standard) => ({ ...analysis, reqs: Object.fromEntries(std.requirements.map((r) => [r.id, analysis.reqs[r.text]])) });

async function analyzeOne(c: Candidate, state: State, std: Standard, settings: Settings, t: Copy) {
  // Without a key, samples use prewritten results. Search both locales: the page language may have changed since loading.
  const sample = !settings.key && c.demo ? Object.values(demos).flatMap((x) => x.candidates).find((d) => d.name === c.demo) : undefined;
  const raw = sample
    ? sampleRaw(sample, std)
    : await chat(settings, analysisMessages(state, splitOrders(c.text).clean, t), t);
  return { name: (!sample && cleanName(raw?.info?.name, c.text)) || c.name, analysis: cleanAnalysis(raw, std, c.text, c.hidden), source: sample ? "demo" as const : "ai" as const, error: "" };
}

export function MatchStep({ state, std, settings, update, toast, busy, setBusy, onSettings, onBack }: Props) {
  const t = useCopy();
  const m = t.match;
  const ask = useConfirm();
  const [opened, setOpened] = useState<{ id: string; side: Side } | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [filter, setFilter] = useState<Band | "all">("all");
  const [down, setDown] = useState(true);
  const [over, setOver] = useState(false);
  const [reading, setReading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const rows = state.candidates.map((c) => ({ c, r: c.analysis && !isStale(c, std) ? buildReport(state, c.analysis, t) : null }));
  // Resumes without a score always stay at the bottom.
  const ranked = [...rows].sort((a, b) => {
    const x = a.r?.overall.value ?? null; const y = b.r?.overall.value ?? null;
    return x === null || y === null ? Number(x === null) - Number(y === null) : down ? y - x : x - y;
  });
  const shown = ranked.filter((x) => filter === "all" || (x.r && bandOf(x.r.overall.value) === filter));
  const picked = ranked.filter((x) => x.r && picks.includes(x.c.id));
  const pending = rows.filter((x) => !x.r).map((x) => x.c);
  const running = busy.length > 0;
  const chosen = pending.filter((c) => picks.includes(c.id));
  const targets = chosen.length ? chosen : pending;
  const needsKey = !settings.key && targets.some((c) => !c.demo);
  const open = state.candidates.find((c) => c.id === opened?.id);
  const patch = (id: string, change: Partial<Candidate>) => update((s) => { const c = s.candidates.find((x) => x.id === id); if (c) Object.assign(c, change); });

  const analyze = async (list: Candidate[]) => {
    setBusy(list.map((c) => c.id));
    setPicks((ids) => ids.filter((id) => !list.some((c) => c.id === id)));
    for (const c of list) {
      try {
        const done = await analyzeOne(c, state, std, settings, t);
        done.analysis.education = keepEdits(done.analysis.education ?? [], c.analysis?.education);
        patch(c.id, done);
        if (done.source === "ai") await saveRecord(toRecord({ ...c, name: done.name }, state, done.analysis, t)).catch((e) => { console.error(e); toast(t.history.saveFailed); });
      } catch (e) { patch(c.id, { error: (e as Error).message }); }
      setBusy((ids) => ids.filter((id) => id !== c.id));
    }
  };
  const addFiles = async (files: File[]) => {
    if (!files.length || running || reading) return;
    setReading(true);
    const added: Candidate[] = [];
    const failed: string[] = [];
    for (const file of files) {
      try {
        const resume = await parseResume(file, t);
        added.push({ id: newId(), name: findName(resume.text, file.name) || file.name.replace(/\.[^.]+$/, ""), named: true, ...resume, analysis: null, error: "" });
      } catch (e) { failed.push(t.msg.fileError(file.name, (e as Error).message)); }
    }
    setReading(false);
    if (added.length) { update((s) => { s.candidates.push(...added); }); setFilter("all"); }
    toast(failed.length ? failed.join("; ") : t.msg.filesRead(added.length));
  };
  const remove = async (c: Candidate) => {
    if (!(await ask(t.ask.remove(c.name)))) return;
    setOpened(null);
    update((s) => { s.candidates = s.candidates.filter((x) => x.id !== c.id); });
  };
  const setEducation = (c: Candidate, education: Education[]) => {
    patch(c.id, { analysis: { ...c.analysis!, education } });
    if (c.source === "ai") updateEducation(c.id, education).catch((e) => { console.error(e); toast(t.history.saveFailed); });
  };
  const pick = (id: string) => setPicks((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const pickTodo = (on: boolean) => {
    setFilter("all");
    setPicks((ids) => [...ids.filter((id) => !pending.some((c) => c.id === id)), ...(on ? pending.map((c) => c.id) : [])]);
  };
  // Best matches first, within the current filter.
  const done = shown.filter((x) => x.r).map((x) => x.c.id).slice(0, PICK_MAX);
  const allDone = done.length > 0 && done.every((id) => picks.includes(id));
  const pickDone = (on: boolean) => setPicks((ids) => [...ids.filter((id) => pending.some((c) => c.id === id)), ...(on ? done : [])]);
  const compare = () => { setComparing(true); scrollTo(0, 0); };
  const start = (c: Candidate) => (!settings.key && !c.demo ? onSettings() : void analyze([c]));
  const choose = () => picker.current?.click();

  const status = (c: Candidate, r: Report | null) => {
    // Resumes are analyzed one after another.
    if (busy[0] === c.id) return <span className="working"><Hourglass />{m.busy}</span>;
    if (busy.includes(c.id)) return <span className="muted">{m.todo}</span>;
    if (c.error) return <span className="bad">{m.failed}</span>;
    if (r) return <Hard {...r} />;
    return <span className={c.analysis ? "warn" : "muted"}>{c.analysis ? m.stale : m.todo}</span>;
  };

  const terms = (["budget", "weeks"] as const).flatMap((k) => { const v = state.job[k]; return v === "" ? [] : [termText(k, v, t)]; });
  const back = { label: m.back, onClick: onBack };
  const clear = <button className="btn quiet" onClick={() => setPicks([])}>{m.unpick}</button>;
  const bar = running ? <ActionBar step={3} hint={m.analyzing(busy.length)} label={m.busy} busy />
    : reading ? <ActionBar step={3} hint={m.reading} label={m.add} busy />
    : comparing ? null
      : chosen.length ? <ActionBar step={3} back={back} hint={needsKey ? m.guideSetup : m.doPicked(chosen.length)} extra={<>{clear}{picked.length > 1 && <button className="btn" onClick={compare}>{m.compareN(picked.length)}</button>}</>} label={needsKey ? m.setup : m.analyzePicked(chosen.length)} onNext={() => (needsKey ? onSettings() : void analyze(chosen))} />
      : picked.length > 1 ? <ActionBar step={3} back={back} hint={m.doCompare(picked.length)} extra={clear} label={m.compareN(picked.length)} onNext={compare} />
        : needsKey ? <ActionBar step={3} back={back} hint={m.guideSetup} label={m.setup} onNext={onSettings} />
          : pending.length ? <ActionBar step={3} back={back} hint={m.doAnalyze(pending.length)} label={m.analyzeN(pending.length)} onNext={() => analyze(pending)} />
            : rows.length > 1 ? <ActionBar step={3} back={back} hint={m.pickHint} label={t.compare.title} disabled />
              : <ActionBar step={3} back={back} hint={rows.length ? m.doAddMore : m.doAdd} label={m.add} onNext={choose} />;

  return (
    <div className={`page ${over ? "over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); void addFiles([...e.dataTransfer.files]); }}>
      <input ref={picker} type="file" hidden multiple accept=".pdf,.docx,.txt" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void addFiles(files); }} />
      {comparing && picked.length > 1 ? (
        <CompareTable columns={picked.map(({ c, r }) => toColumn({ id: c.id, name: c.name, value: r!.overall.value, order: std.dims, requirements: std.requirements, analysis: c.analysis! }))}
          onBack={() => setComparing(false)} onOpen={(id) => setOpened({ id, side: "analysis" })} />
      ) : (
        <>
          <div className="row between">
            <div><h1>{m.title(state.job.title)}</h1>{terms.length > 0 && <p className="muted">{terms.join(t.htmlLang === "en" ? ", " : "，")}</p>}</div>
            {rows.length > 0 && <button className="btn" disabled={running || reading} onClick={choose}>{m.add}</button>}
          </div>
          {!rows.length ? <button className="drop" disabled={reading} onClick={choose}>{reading ? <span className="waiting" role="status"><Hourglass />{m.reading}</span> : <><b>{m.drop}</b><span className="muted">{m.dropHint}</span></>}</button> : (
            <>
              <div className="row picks">
                {pending.length > 0 && <label className="tick"><input type="checkbox" checked={chosen.length === pending.length} disabled={running} onChange={(e) => pickTodo(e.target.checked)} />{m.pickTodo(pending.length)}</label>}
                {done.length > 1 && <label className="tick"><input type="checkbox" checked={allDone} disabled={running} onChange={(e) => pickDone(e.target.checked)} />{m.pickDone(shown.filter((x) => x.r).length, PICK_MAX)}</label>}
                {rows.some((x) => x.r) && <Seg label={m.filter} value={filter} onChange={setFilter} options={[["all", m.all], ...(["high", "mid", "low"] as const).map((v): [Band, string] => [v, `${t.bands[v]} ${rows.filter((x) => x.r && bandOf(x.r.overall.value) === v).length}`])]} />}
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col"><span className="sr-only">{m.cols.pick}</span></th>
                      <th scope="col">{m.cols.name}</th>
                      <th scope="col">{m.cols.education}</th>
                      <th scope="col" aria-sort={down ? "descending" : "ascending"}><button title={m.sortBy} onClick={() => setDown(!down)}>{m.cols.score} {down ? "↓" : "↑"}</button></th>
                      <th scope="col">{m.cols.verdict}</th><th scope="col">{m.cols.top}</th><th scope="col">{m.cols.worry}</th><th scope="col" className="act">{m.cols.act}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map(({ c, r }) => {
                      const on = picks.includes(c.id);
                      const full = Boolean(r) && !on && picked.length >= PICK_MAX;
                      return (
                        <tr key={c.id} className={on ? "on" : ""}>
                          <td><input type="checkbox" aria-label={m.pickOne(c.name)} title={full ? m.pickMax : undefined} checked={on} disabled={full || running} onChange={() => pick(c.id)} /></td>
                          <th scope="row" className="name" title={c.name}>{c.name}</th>
                          <td>{r && <EducationCell list={c.analysis!.education} />}</td>
                          <td>{r && <Score value={r.overall.value} />}</td>
                          <td>{status(c, r)}{r && c.analysis?.risks && c.analysis.risks.length > 0 && <small className="risk-line"><RiskCell full risks={c.analysis.risks} /></small>}</td>
                          <td><span className="brief">{r?.top}</span></td>
                          <td><span className="brief">{c.error || r?.worry}</span></td>
                          <td className="act"><button className="btn" aria-label={`${m.viewResume} ${c.name}`} onClick={() => setOpened({ id: c.id, side: "resume" })}>{m.viewResume}</button>{r ? <button className="btn strong" aria-label={`${m.view} ${c.name}`} onClick={() => setOpened({ id: c.id, side: "analysis" })}>{m.view}</button> : <button className="btn accent" disabled={running} aria-label={`${c.analysis ? m.again : m.analyzeOne} ${c.name}`} onClick={() => start(c)}>{c.analysis ? m.again : m.analyzeOne}</button>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {!shown.length && <p className="muted">{m.noMatch}</p>}
              </div>
            </>
          )}
        </>
      )}
      {open && (
        <CandidateDialog key={open.id} c={open} side={opened!.side} {...{ state, std, running }} onSide={(side) => setOpened({ id: open.id, side })} onClose={() => setOpened(null)}
          onAnalyze={() => start(open)} onRemove={() => void remove(open)} onEducation={(list) => setEducation(open, list)} />
      )}
      {bar}
    </div>
  );
}
