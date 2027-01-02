import { useEffect, useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { buildReport, isStale, type Analysis, type Candidate, type Point, type Report as ReportData, type Standard, type State } from "@/lib/core";
import type { Education } from "@/lib/education";
import { statusText } from "./CompareTable";
import { EducationEditor } from "./EducationView";
import { ProfileSection, RiskSection } from "./ProfileView";
import { Abilities } from "./Abilities";
import { Hard, Hourglass, Line, Score, Seg, useModal } from "./ui";

/** The two things to look at for one person, in the same order as the buttons in the list. */
export type Side = "resume" | "analysis";
interface Props {
  c: Candidate; side: Side; state: State; std: Standard; running: boolean;
  onSide: (side: Side) => void; onClose: () => void; onAnalyze: () => void; onRemove: () => void; onEducation: (list: Education[]) => void;
}

const part = (id: string) => ({ id: `part-${id}`, tabIndex: -1 });

/** What there is to read. The bar is dark next to whatever is on screen now; a click jumps there. */
function Contents({ groups }: { groups: [string, string][][] }) {
  const m = useCopy().match;
  const [seen, setSeen] = useState<string[]>([]);
  const ids = groups.flat().map(([id]) => id).join();
  useEffect(() => {
    const watch = new IntersectionObserver((list) => setSeen((old) => {
      const now = new Set(old);
      for (const x of list) { const id = x.target.id.slice(5); if (x.isIntersecting) now.add(id); else now.delete(id); }
      return [...now];
    }), { rootMargin: "-24px 0px" });
    for (const id of ids.split(",")) { const el = document.getElementById(`part-${id}`); if (el) watch.observe(el); }
    return () => { watch.disconnect(); setSeen([]); };
  }, [ids]);
  const jump = (id: string) => { const el = document.getElementById(`part-${id}`); el?.scrollIntoView({ block: "start" }); el?.focus({ preventScroll: true }); };
  return (
    <nav className="toc" aria-label={m.contents}>
      {groups.map((g, i) => g.length > 0 && <div key={i}>{g.map(([id, name]) => <button key={id} className={seen.includes(id) ? "seen" : ""} onClick={() => jump(id)}>{name}</button>)}</div>)}
    </nav>
  );
}

/** Resume and analysis share one window. Both stay mounted, so switching back returns to the same place. */
export function CandidateDialog({ c, side, state, std, running, onSide, onClose, onAnalyze, onRemove, onEducation }: Props) {
  const t = useCopy();
  const m = t.match;
  const dialog = useModal();
  const fresh = c.analysis && !isStale(c, std) ? c.analysis : null;
  const r = fresh && buildReport(state, fresh, t);
  const now: Side = r ? side : "resume";
  const groups: [string, string][][] = [
    [["result", m.cols.verdict], ["risks", t.risk.title], ["points", m.points], ["profile", t.profile.title], ["education", t.education.title]],
    [["abilities", m.radar], ...(std.requirements.length ? [["reqs", t.compare.reqs] as [string, string]] : []), ["asks", m.asks]],
  ];
  const keys = (e: React.KeyboardEvent) => {
    if (!r || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest("input, textarea, .select, .options")) return;
    const to: Side | null = e.key === "ArrowLeft" ? "resume" : e.key === "ArrowRight" ? "analysis" : null;
    if (!to) return;
    onSide(to);
    // The side that had the focus is about to be hidden; keep the keyboard inside the dialog.
    dialog.current?.querySelector<HTMLElement>(`.seg .t-${to}`)?.focus();
  };
  return (
    <dialog ref={dialog} className="person" aria-labelledby="person-name" onKeyDown={keys} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="person-in">
        <header>
          <h1 id="person-name">{c.name}</h1>
          {r && <><Score value={r.overall.value} /><Hard {...r} /><Seg label={m.sides} value={now} onChange={onSide} options={[["resume", m.viewResume], ["analysis", m.view]]} /></>}
          <button className="btn" onClick={onClose}>{t.ui.close}</button>
        </header>
        <div className="sides">
          <section className="resume" aria-label={m.resume} inert={now !== "resume"}>
            <div>
              {c.error && <p className="bad" role="alert">{c.error}</p>}
              {!r && !c.error && <p className="muted">{c.analysis ? m.staleNote : m.notYet}</p>}
              <pre>{c.text}</pre>
            </div>
          </section>
          {fresh && r && (
            <div className="person-body" inert={now !== "analysis"}>
              <Contents groups={groups} />
              <div className="person-col">
                {c.error && <p className="bad" role="alert">{c.error}</p>}
                <Overview c={c} a={fresh} r={r} />
                <section {...part("profile")}><ProfileSection profile={fresh.profile} text={c.text} /></section>
                <div {...part("education")}><EducationEditor list={fresh.education} onChange={onEducation} /></div>
              </div>
              <div className="person-col">
                <section {...part("abilities")}><Abilities dims={fresh.dims} std={std} /></section>
                {std.requirements.length > 0 && <section {...part("reqs")}><Requirements a={fresh} std={std} /></section>}
                <section {...part("asks")}><h2>{m.asks}</h2>{r.asks.length ? <ol className="asks">{r.asks.map((x, i) => <li key={i}>{x}</li>)}</ol> : <p className="muted">{m.noAsks}</p>}</section>
              </div>
            </div>
          )}
        </div>
        <footer>
          <button className="btn quiet" disabled={running} onClick={onRemove}>{m.remove}</button>
          <button className={`btn ${fresh ? "" : "primary"}`} disabled={running} onClick={() => { onSide("analysis"); onAnalyze(); }}>{running ? <><Hourglass />{m.busy}</> : c.analysis ? m.again : m.analyze}</button>
        </footer>
      </div>
    </dialog>
  );
}

export function Points({ items, empty }: { items: Point[]; empty: string }) {
  return items.length ? <ul className="plain">{items.map((x, i) => <li key={i}><b>{x.item}</b>{x.reason && <span className="muted"> {x.reason}</span>}</li>)}</ul> : <p className="muted">{empty}</p>;
}

/** What to make of this person, most urgent first. */
function Overview({ c, a, r }: { c: Candidate; a: Analysis; r: ReportData }) {
  const t = useCopy();
  const m = t.match;
  return (
    <>
      <section {...part("result")} className="fields">
        <p><b>{r.basis}</b></p>
        <p>{a.summary}</p>
        {c.source === "demo" && <small>{m.sample}</small>}
      </section>
      <section {...part("risks")}><RiskSection risks={a.risks} /></section>
      <div {...part("points")} className="pair">
        <section><h2>{m.good}</h2><Points items={r.good} empty={m.noGood} /></section>
        <section><h2>{m.bad}</h2><Points items={r.bad} empty={m.noBad} /></section>
      </div>
    </>
  );
}

function Requirements({ a, std }: { a: Analysis; std: Standard }) {
  const t = useCopy();
  const m = t.match;
  // What needs attention comes first; within a group the most important stays on top.
  const tones = ["bad", "warn", "muted", "good"];
  const reqs = std.requirements.map((q) => { const x = a.reqs[q.id]; const [text, tone] = statusText(q.type, x.status, t); return { q, x, text, tone }; })
    .sort((x, y) => tones.indexOf(x.tone) - tones.indexOf(y.tone));
  const count = (...of: string[]) => reqs.filter((x) => of.includes(x.tone)).length;
  const tally: [string, string, number][] = [[m.no, "bad", count("bad", "warn")], [m.unknown, "muted", count("muted")], [m.yes, "good", count("good")]];
  return (
    <>
      <div className="heading"><h2>{t.compare.reqs}</h2>{tally.map(([name, tone, n]) => n > 0 && <b key={name} className={tone}>{name} {n}</b>)}</div>
      <ul className="lines">{reqs.map(({ q, x, text, tone }) => <Line key={q.id} tag={text} tone={tone} quote={x.quote}>{q.text}</Line>)}</ul>
    </>
  );
}
