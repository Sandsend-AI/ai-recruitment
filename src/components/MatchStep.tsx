import { useRef, useState } from "react";
import { demos, type Copy } from "@/content";
import { useCopy } from "@/content/CopyProvider";
import { activeRequirements, analysisMessages, cleanAnalysis, DIMS, evaluate, signature, type Analysis, type Candidate, type Requirement, type Standard, type State, type Status } from "@/lib/core";
import { chat, parseResume, type Settings } from "@/lib/services";
import { Radar } from "./Radar";
import { GuideBar, Ring, Rise, Tag, VERDICT_CLS, type StepProps } from "./ui";

interface Props extends StepProps {
  std: Standard;
  settings: Settings;
  busy: string[];
  setBusy: React.Dispatch<React.SetStateAction<string[]>>;
  onSettings: () => void;
}

export const newId = () => crypto.randomUUID();
const isStale = (c: Candidate, std: Standard) => Boolean(c.analysis) && c.signature !== signature(std);

async function analyzeOne(c: Candidate, state: State, std: Standard, settings: Settings, t: Copy): Promise<Partial<Candidate>> {
  // Without a key, samples use prewritten results. Search both locales: the page language may have changed since loading.
  const sample = !settings.key && c.demo ? Object.values(demos).flatMap((x) => x.candidates).find((d) => d.name === c.demo) : undefined;
  // Samples resolve instantly; hold briefly so the scanning state is visible.
  if (sample) await new Promise((done) => setTimeout(done, 900));
  const raw = sample
    ? { ...sample.analysis, reqs: Object.fromEntries(activeRequirements(std).map((r) => [r.id, sample.analysis.reqs[r.origin]])) }
    : await chat(settings, analysisMessages(state, c.text, t), t);
  return { analysis: cleanAnalysis(raw, std, c.text), signature: signature(std), source: sample ? "demo" : "ai", error: "" };
}

export function MatchStep({ state, std, settings, update, toast, busy, setBusy, onSettings }: Props) {
  const t = useCopy();
  const m = t.match;
  const [selected, setSelected] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const ranked = state.candidates
    .map((c) => ({ c, r: c.analysis && !isStale(c, std) ? evaluate(state, c.analysis, t).overall : null }))
    .sort((a, b) => (b.r?.value ?? -1) - (a.r?.value ?? -1));
  const pending = state.candidates.filter((c) => !c.analysis || isStale(c, std));
  const running = busy.length > 0;
  // While a batch runs, follow the resume being checked.
  const current = state.candidates.find((c) => c.id === (running ? busy[0] : selected)) ?? ranked[0]?.c;
  const needsKey = !settings.key && pending.some((c) => !c.demo);

  const analyze = async (list: Candidate[]) => {
    setBusy(list.map((c) => c.id));
    for (const c of list) {
      let patch: Partial<Candidate>;
      try { patch = await analyzeOne(c, state, std, settings, t); } catch (e) { patch = { error: (e as Error).message }; }
      update((s) => { const target = s.candidates.find((x) => x.id === c.id); if (target) Object.assign(target, patch); });
      setBusy((ids) => ids.filter((id) => id !== c.id));
    }
    setSelected(list.length === 1 ? list[0].id : null);
  };
  const addFiles = async (files: File[]) => {
    if (!files.length || running) return;
    const added: Candidate[] = [];
    const failed: string[] = [];
    for (const file of files) {
      try {
        added.push({ id: newId(), name: file.name.replace(/\.[^.]+$/, ""), text: await parseResume(file, t), analysis: null, error: "" });
      } catch (e) { failed.push(t.msg.fileError(file.name, (e as Error).message)); }
    }
    if (added.length) {
      update((s) => { s.candidates.push(...added); });
      setSelected(added[added.length - 1].id);
    }
    toast(failed.length ? failed.join("; ") : t.msg.filesRead(added.length));
  };
  const remove = (c: Candidate) => {
    if (confirm(t.msg.removeConfirm)) update((s) => { s.candidates = s.candidates.filter((x) => x.id !== c.id); });
  };
  const nextPerson = () => {
    const i = ranked.findIndex((x) => x.c.id === current?.id);
    setSelected(ranked[(i + 1) % ranked.length].c.id);
    scrollTo({ top: 0, behavior: "smooth" });
  };
  const status = (c: Candidate, r: (typeof ranked)[number]["r"]) => {
    if (busy.includes(c.id)) return <Tag>{m.busy}</Tag>;
    if (c.error) return <Tag cls="bad">{m.failed}</Tag>;
    if (isStale(c, std)) return <Tag cls="warn">{m.stale}</Tag>;
    return r ? <Tag cls={VERDICT_CLS[r.verdict]}>{t.verdicts[r.verdict]}</Tag> : <Tag>{m.todo}</Tag>;
  };
  const choose = () => picker.current?.click();
  const scanning = current ? busy.includes(current.id) : false;

  return (
    <div className="stack" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); void addFiles([...e.dataTransfer.files]); }}>
      <div><h1>{m.heading}</h1><p className="lead">{m.sub(state.job.title)}</p></div>
      <input ref={picker} type="file" hidden multiple accept=".pdf,.docx,.txt" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void addFiles(files); }} />
      <button className={`drop ${over ? "over" : ""} ${current ? "slim" : ""}`} disabled={running} onClick={choose}>
        <b>+ {m.drop}</b><span className="note">{m.dropHint}</span>
      </button>
      {current && (
        <div className="cand-layout">
          <div className="cand-list">
            {ranked.map(({ c, r }) => (
              <button key={c.id} className={`cand ${c.id === current.id ? "on" : ""}`} aria-pressed={c.id === current.id} disabled={running} onClick={() => setSelected(c.id)}>
                <span><b>{c.name}</b>{status(c, r)}</span>
                {r && <Ring value={r.value} size={48} tone={VERDICT_CLS[r.verdict]} />}
              </button>
            ))}
          </div>
          <Detail key={`${current.id}-${scanning}`} c={current} state={state} std={std} scanning={scanning}>
            {current.error && <p className="error">{current.error}</p>}
            <div className="row">
              <button className="btn small" disabled={running} onClick={() => (!settings.key && !current.demo ? onSettings() : analyze([current]))}>{current.analysis ? m.again : m.analyze}</button>
              <button className="btn small quiet" disabled={running} onClick={() => remove(current)}>{m.remove}</button>
            </div>
          </Detail>
        </div>
      )}
      {running ? <GuideBar hint={m.guideBusy} progress={0.7 + 0.3 * (1 - pending.length / state.candidates.length)} label={m.busy} busy />
        : !current ? <GuideBar hint={m.guideEmpty} progress={0.68} label={m.pick} onNext={choose} />
          : needsKey ? <GuideBar hint={m.guideSetup} progress={0.72} label={m.setup} onNext={onSettings} />
            : pending.length ? <GuideBar hint={m.guideRun(pending.length)} progress={0.75} label={m.analyzeN(pending.length)} onNext={() => analyze(pending)} />
              : <GuideBar hint={m.guideDone} progress={1} extra={ranked.length > 1 && <button className="btn quiet" onClick={choose}>{m.addMore}</button>}
                label={ranked.length > 1 ? m.nextPerson : m.addMore} onNext={ranked.length > 1 ? nextPerson : choose} />}
    </div>
  );
}

function reqTag(r: Requirement, s: Status, { match: m }: Copy): [string, string] {
  if (r.type === "veto") return s === "yes" ? [m.hit, "bad"] : s === "no" ? [m.notHit, "good"] : [m.notSeen, ""];
  return s === "yes" ? [m.yes, "good"] : s === "no" ? [m.no, r.type === "must" ? "bad" : "warn"] : [m.unknown, "warn"];
}

function List({ items, empty, cls = "" }: { items: string[]; empty: string; cls?: string }) {
  return items.length ? <ul className={cls}>{items.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="muted">{empty}</p>;
}

function Detail({ c, state, std, scanning, children }: { c: Candidate; state: State; std: Standard; scanning: boolean; children: React.ReactNode }) {
  const m = useCopy().match;
  if (scanning) {
    return <div className="panel scan" role="status"><b>{m.scanning} · {c.name}</b><pre aria-hidden="true">{c.text}</pre><i aria-hidden="true" /></div>;
  }
  if (!c.analysis || isStale(c, std)) {
    return (
      <div className="detail">
        <section className="panel"><h2>{c.name}</h2><p className="muted">{c.analysis ? m.staleNote : m.notYet}</p>{children}</section>
        <details className="panel"><summary>{m.resume}</summary><pre>{c.text}</pre></details>
      </div>
    );
  }
  return <Report c={c} a={c.analysis} state={state} std={std}>{children}</Report>;
}

const TABS = ["why", "asks", "evidence", "resume"] as const;

function Report({ c, a, state, std, children }: { c: Candidate; a: Analysis; state: State; std: Standard; children: React.ReactNode }) {
  const t = useCopy();
  const m = t.match;
  const [tab, setTab] = useState<(typeof TABS)[number]>("why");
  const { overall: o, views, gap } = evaluate(state, a, t);
  const reqs = activeRequirements(std);
  const good: string[] = [];
  const bad: string[] = [];
  for (const r of reqs) {
    const { status, reason } = a.reqs[r.id];
    if (r.type !== "veto" && status === "yes") good.push(m.because(r.text, reason));
    if (status === (r.type === "veto" ? "yes" : "no")) bad.push(m.because(r.text, reason || m.noEvidence));
  }
  for (const d of DIMS) {
    const { score, reason } = a.dims[d.id];
    if (score === null || std.weights[d.id] < 3) continue;
    if (score === 4) good.push(m.because(m.strong(t.dims[d.id].name), reason));
    if (score <= 1) bad.push(m.because(m.weak(t.dims[d.id].name), reason));
  }
  const rank = (r: Requirement) => (a.reqs[r.id].status === "unknown" ? 0 : 1);
  const asks = reqs
    .filter((r) => a.reqs[r.id].ask || (r.type === "must" && a.reqs[r.id].status === "unknown"))
    .sort((x, y) => rank(x) - rank(y))
    .map((r) => a.reqs[r.id].ask || m.askFallback(r.text));
  const basis = o.failed.length ? m.failedOn(o.failed.map((r) => r.text))
    : o.verdict === "no" ? m.lowScore
      : o.unknown.length ? m.checkFirst(o.unknown.map((r) => r.text))
        : o.coverage < 0.6 ? m.thin
          : o.verdict === "yes" ? m.passed : m.middling;

  return (
    <div className="detail">
      <Rise className={`panel verdict ${VERDICT_CLS[o.verdict]}`}>
        <div className="verdict-in">
          <Ring value={o.value} size={132} tone={VERDICT_CLS[o.verdict]} />
          <div className="stack tight">
            <div className="row"><h2 className="person">{c.name}</h2><Tag cls={`${VERDICT_CLS[o.verdict]} lg`}>{t.verdicts[o.verdict]}</Tag>{c.source === "demo" && <Tag>{m.sample}</Tag>}</div>
            <b>{basis}</b><p className="muted">{a.summary}</p>
            {children}
          </div>
        </div>
        <p className="note">{m.coverage(Math.round(o.coverage * 100))}</p>
      </Rise>
      <Rise delay={0.1} className="panel">
        <h2>{m.views}</h2>
        <div className="grid3">
          {views.map((v) => (
            <div className="view" key={v.role}><Ring value={v.value} size={76} tone={VERDICT_CLS[v.verdict]} /><div><b>{t.roles[v.role]}</b><Tag cls={VERDICT_CLS[v.verdict]}>{t.verdicts[v.verdict]}</Tag></div></div>
          ))}
        </div>
        {gap && <p className="gap">{gap}</p>}
        <p className="note">{m.viewsHint}</p>
      </Rise>
      <Radar state={state} std={std} analysis={a} />
      <section className="panel">
        <div className="seg" role="group">{TABS.map((k) => <button key={k} aria-pressed={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{m.tabs[k]}</button>)}</div>
        <Rise key={tab}>
          {tab === "why" && (
            <div className="grid2">
              <div><h3 className="type-plus">{m.good}</h3><List items={good} empty={m.noGood} cls="yes" /></div>
              <div><h3 className="type-veto">{m.bad}</h3><List items={bad} empty={m.noBad} cls="no" /></div>
            </div>
          )}
          {tab === "asks" && <List items={asks} empty={m.noAsks} cls="asks" />}
          {tab === "resume" && <pre>{c.text}</pre>}
          {tab === "evidence" && (
            <>
              {reqs.map((r) => {
                const x = a.reqs[r.id];
                const [text, cls] = reqTag(r, x.status, t);
                return (
                  <div className="item" key={r.id}>
                    <div className="row between"><span>{r.text} <span className="note">{t.types[r.type]}</span></span><Tag cls={cls}>{text}</Tag></div>
                    {x.quote && <blockquote>{x.quote}</blockquote>}
                  </div>
                );
              })}
              <h3 className="sub">{m.scores}</h3>
              {DIMS.map((d) => {
                const x = a.dims[d.id];
                return (
                  <div className="item" key={d.id}>
                    <div className="row between"><span>{t.dims[d.id].name} <span className="note">{m.weight(std.weights[d.id])}</span></span><Tag>{x.score === null ? m.unknown : `${x.score} / 4`}</Tag></div>
                    {x.quote && <blockquote>{x.quote}</blockquote>}
                  </div>
                );
              })}
            </>
          )}
        </Rise>
      </section>
    </div>
  );
}
