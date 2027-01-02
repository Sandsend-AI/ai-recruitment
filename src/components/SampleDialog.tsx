import { useMemo, useState } from "react";
import { demos } from "@/content";
import { useCopy, useLocale } from "@/content/CopyProvider";
import { buildReport, buildStandard, cleanAnalysis, emptyState, newId, newNeed, termText } from "@/lib/core";
import { statusText } from "./CompareTable";
import { EducationCell } from "./EducationView";
import { Arrow } from "./Home";
import { sampleRaw } from "./MatchStep";
import { Hard, Score, useModal } from "./ui";

/** A read-only walk through a fictional job. Builds its own data and never touches the current job. */
export function SampleDialog({ startLabel, onStart, onClose }: { startLabel: string; onStart: () => void; onClose: () => void }) {
  const t = useCopy();
  const s = t.sample;
  const m = t.match;
  const demo = demos[useLocale()];
  const dialog = useModal();
  const [at, setAt] = useState(0);
  const last = s.steps.length - 1;

  const { state, std, people } = useMemo(() => {
    const state = emptyState();
    state.job = { ...demo.job, needs: demo.job.needs.map((n) => newNeed(n.text, n.type)), splitFrom: demo.job.jd };
    state.items = demo.items.map((x) => ({ ...x, id: newId() }));
    const std = buildStandard(state);
    const people = demo.candidates.map((c) => {
      const a = cleanAnalysis(sampleRaw(c, std), std, c.text);
      return { name: c.name, a, r: buildReport(state, a, t) };
    }).sort((x, y) => (y.r.overall.value ?? 0) - (x.r.overall.value ?? 0));
    return { state, std, people };
  }, [demo, t]);

  const { job } = state;
  const terms = (["budget", "weeks"] as const).flatMap((k) => (job[k] === "" ? [] : termText(k, job[k], t)));
  const keys = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft") setAt(Math.max(0, at - 1));
    if (e.key === "ArrowRight") setAt(Math.min(last, at + 1));
  };

  return (
    <dialog ref={dialog} className="sample" aria-labelledby="sample-title" onKeyDown={keys} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sample-in">
        <header>
          <div><h1 id="sample-title">{s.title}</h1><p className="muted">{s.note}</p></div>
          <button className="icon" aria-label={t.ui.close} onClick={onClose}>×</button>
        </header>
        <nav aria-label={s.stepsLabel}>{s.steps.map(([name], i) => <button key={name} aria-current={i === at ? "step" : undefined} onClick={() => setAt(i)}><b>{i + 1}</b>{name}</button>)}</nav>
        <div className="sample-body" key={at} tabIndex={0} role="group" aria-labelledby="sample-step">
          <h2 id="sample-step" aria-live="polite">{s.steps[at][1]}</h2>
          {at === 0 && <><p><b>{job.title}</b> <span className="muted">{terms.join(t.htmlLang === "en" ? ", " : "，")}</span></p><pre>{job.jd}</pre></>}
          {at === 1 && (
            <ol className="sample-rank">{state.items.map((x, i) => (
              <li key={x.id}><span className="rank">{i + 1}</span><span>{x.dim ? t.dims[x.dim].name : x.text}</span>{!x.dim && <small>{t.types[x.type]}</small>}</li>
            ))}</ol>
          )}
          {at === 2 && (
            <ul className="sample-people">{people.map(({ name, a, r }) => (
              <li key={name}>
                <div className="row"><b>{name}</b><Score value={r.overall.value} /><Hard {...r} /></div>
                <p>{a.summary}</p>
                <dl>
                  {r.top && <div><dt>{m.cols.top}</dt><dd>{r.top}</dd></div>}
                  {r.worry && <div><dt>{m.cols.worry}</dt><dd>{r.worry}</dd></div>}
                  {r.asks[0] && <div><dt>{m.asks}</dt><dd>{r.asks[0]}</dd></div>}
                </dl>
              </li>
            ))}</ul>
          )}
          {at === 3 && (
            <div className="table-wrap">
              <table className="compare">
                <thead><tr><th scope="col"><span className="sr-only">{t.compare.item}</span></th>{people.map(({ name, r }) => <th key={name} scope="col"><b>{name}</b><span className="row"><Score value={r.overall.value} /></span></th>)}</tr></thead>
                <tbody>
                  <tr><th scope="row">{t.education.title}</th>{people.map(({ name, a }) => <td key={name}><EducationCell list={a.education} /></td>)}</tr>
                  {std.requirements.map((q) => (
                    <tr key={q.id}><th scope="row">{q.text}<small>{t.types[q.type]}</small></th>{people.map(({ name, a }) => { const [text, tone] = statusText(q.type, a.reqs[q.id].status, t); return <td key={name} className={tone}>{text}</td>; })}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {/* Neither button is ever disabled, so the keyboard focus stays put while paging. */}
        <footer>
          <button className="pill white" onClick={() => (at ? setAt(at - 1) : onClose())}>{at ? s.prev : t.ui.close}</button>
          <span className="muted">{at + 1} / {last + 1}</span>
          <button className="pill" onClick={() => (at < last ? setAt(at + 1) : onStart())}>{at < last ? s.next : startLabel}<Arrow /></button>
        </footer>
      </div>
    </dialog>
  );
}
