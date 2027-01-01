import { useRef, useState } from "react";
import { activeRequirements, analysisMessages, cleanAnalysis, DIMS, evaluate, signature, TYPES, type Candidate, type Requirement, type Standard, type State, type Status } from "@/lib/core";
import * as demo from "@/lib/demo";
import { chat, parseResume, type Settings } from "@/lib/services";
import { Tag, VERDICT, type StepProps } from "./ui";

interface Props extends StepProps {
  std: Standard;
  settings: Settings;
  busy: string[];
  setBusy: React.Dispatch<React.SetStateAction<string[]>>;
}

export const newId = () => crypto.randomUUID();
const isStale = (c: Candidate, std: Standard) => Boolean(c.analysis) && c.signature !== signature(std);

async function analyzeOne(c: Candidate, state: State, std: Standard, settings: Settings): Promise<Partial<Candidate>> {
  // Without a key, sample candidates fall back to their prewritten results.
  const sample = !settings.key && c.demo ? demo.candidates.find((d) => d.name === c.demo) : undefined;
  const raw = sample
    ? { ...sample.analysis, reqs: Object.fromEntries(activeRequirements(std).map((r) => [r.id, sample.analysis.reqs[r.origin]])) }
    : await chat(settings, analysisMessages(state, c.text));
  return { analysis: cleanAnalysis(raw, std, c.text), signature: signature(std), source: sample ? "demo" : "ai", error: "" };
}

export function MatchStep({ state, std, settings, update, toast, busy, setBusy }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const ranked = state.candidates
    .map((c) => ({ c, r: c.analysis && !isStale(c, std) ? evaluate(state, c.analysis).overall : null }))
    .sort((a, b) => (b.r?.value ?? -1) - (a.r?.value ?? -1));
  const current = state.candidates.find((c) => c.id === selected) ?? ranked[0]?.c;
  const pending = state.candidates.filter((c) => !c.analysis || isStale(c, std));

  const analyze = async (list: Candidate[]) => {
    setBusy(list.map((c) => c.id));
    for (const c of list) {
      let patch: Partial<Candidate>;
      try { patch = await analyzeOne(c, state, std, settings); } catch (e) { patch = { error: (e as Error).message }; }
      update((s) => { const target = s.candidates.find((x) => x.id === c.id); if (target) Object.assign(target, patch); });
      setBusy((ids) => ids.filter((id) => id !== c.id));
    }
  };
  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    const added: Candidate[] = [];
    const failed: string[] = [];
    for (const file of files) {
      try {
        added.push({ id: newId(), name: file.name.replace(/\.[^.]+$/, ""), text: await parseResume(file), analysis: null, error: "" });
      } catch (e) { failed.push(`${file.name}：${(e as Error).message}`); }
    }
    if (added.length) {
      update((s) => { s.candidates.push(...added); });
      setSelected(added[added.length - 1].id);
    }
    toast(failed.length ? failed.join("；") : `已读取 ${added.length} 份简历`);
  };
  const remove = (c: Candidate) => {
    if (confirm("删除这份简历和分析结果？")) update((s) => { s.candidates = s.candidates.filter((x) => x.id !== c.id); });
  };

  const statusTag = (c: Candidate, r: (typeof ranked)[number]["r"]) => {
    if (busy.includes(c.id)) return <Tag>分析中…</Tag>;
    if (c.error) return <Tag cls="bad">分析失败</Tag>;
    if (isStale(c, std)) return <Tag cls="warn">需重新分析</Tag>;
    return r ? <Tag cls={VERDICT[r.verdict].cls}>{VERDICT[r.verdict].text}</Tag> : <Tag>待分析</Tag>;
  };

  return (
    <>
      <div className="row between">
        <div className="head"><h1>简历匹配</h1><p className="muted">{state.job.title} · 按三方确认的统一标准分析</p></div>
        {pending.length > 0 && (
          <button className="btn primary" disabled={busy.length > 0} onClick={() => analyze(pending)}>{busy.length ? "分析中…" : `分析 ${pending.length} 份简历`}</button>
        )}
      </div>
      <div
        className={`drop ${over ? "over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void addFiles([...e.dataTransfer.files]); }}
      >
        <b>把简历拖到这里</b>
        <span className="note">支持 PDF、docx、TXT，可一次选多份。文件在本机读取；点击分析后，文字才会发送给 AI。</span>
        <button className="btn" onClick={() => picker.current?.click()}>选择文件</button>
        <input ref={picker} type="file" hidden multiple accept=".pdf,.docx,.txt" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void addFiles(files); }} />
      </div>
      {current ? (
        <div className="cand-layout">
          <div className="cand-list">
            {ranked.map(({ c, r }) => (
              <button key={c.id} className={`cand ${c.id === current.id ? "on" : ""}`} aria-pressed={c.id === current.id} onClick={() => setSelected(c.id)}>
                <b>{c.name}</b>
                <span className="row between">{statusTag(c, r)}<span className="muted">{r && r.value !== null && `${r.value} 分`}</span></span>
              </button>
            ))}
          </div>
          <div className="detail">
            <Detail key={current.id} c={current} state={state} std={std}>
              {current.error && <p className="error">{current.error}</p>}
              <div className="row">
                <button className="btn small" disabled={busy.length > 0} onClick={() => analyze([current])}>{current.analysis ? "重新分析" : "分析这份简历"}</button>
                <button className="btn small quiet" disabled={busy.length > 0} onClick={() => remove(current)}>删除</button>
              </div>
            </Detail>
            <details className="panel"><summary>简历原文</summary><pre>{current.text}</pre></details>
          </div>
        </div>
      ) : <p className="muted">还没有简历。</p>}
    </>
  );
}

function reqTag(r: Requirement, s: Status): [string, string] {
  if (r.type === "veto") return s === "yes" ? ["触发", "bad"] : s === "no" ? ["没有触发", "good"] : ["未发现", ""];
  return s === "yes" ? ["符合", "good"] : s === "no" ? ["不符合", r.type === "must" ? "bad" : "warn"] : ["简历未体现", "warn"];
}

function List({ items, empty }: { items: string[]; empty: string }) {
  return items.length ? <ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="muted">{empty}</p>;
}

function Detail({ c, state, std, children }: { c: Candidate; state: State; std: Standard; children: React.ReactNode }) {
  const a = c.analysis;
  if (!a || isStale(c, std)) {
    return (
      <section className="panel">
        <h2>{c.name}</h2>
        <p className="muted">{a ? "招聘标准已经修改，原来的结论不再适用。" : "还没有分析。"}</p>
        {children}
      </section>
    );
  }
  const { overall: o, views, gap } = evaluate(state, a);
  const reqs = activeRequirements(std);
  const good: string[] = [];
  const bad: string[] = [];
  for (const r of reqs) {
    const { status, reason } = a.reqs[r.id];
    if (r.type !== "veto" && status === "yes") good.push(`${r.text}：${reason}`);
    if (status === (r.type === "veto" ? "yes" : "no")) bad.push(`${r.text}：${reason}`);
  }
  for (const d of DIMS) {
    const { score, reason } = a.dims[d.id];
    if (score === null || std.weights[d.id] < 3) continue;
    if (score === 4) good.push(`${d.name}突出：${reason}`);
    if (score <= 1) bad.push(`${d.name}偏弱：${reason}`);
  }
  const rank = (r: Requirement) => (a.reqs[r.id].status === "unknown" ? 0 : 1);
  const asks = reqs
    .filter((r) => a.reqs[r.id].ask || (r.type === "must" && a.reqs[r.id].status === "unknown"))
    .sort((x, y) => rank(x) - rank(y))
    .map((r) => a.reqs[r.id].ask || `请举例说明：${r.text}`);
  const basis = o.failed.length ? `没有通过：${o.failed.map((r) => r.text).join("、")}`
    : o.verdict === "no" ? "硬性要求没有明确不符，但综合匹配度偏低"
      : o.unknown.length ? `需要先核实：${o.unknown.map((r) => r.text).join("、")}`
        : o.coverage < 0.6 ? "简历信息太少，暂时不能下结论"
          : o.verdict === "yes" ? "硬性要求都已通过" : "硬性要求没有问题，但综合匹配度不够高";

  return (
    <>
      <section className={`panel verdict ${o.verdict}`}>
        <div className="row between">
          <div>
            <div className="row">
              <h2>{c.name}</h2>
              <Tag cls={VERDICT[o.verdict].cls}>{VERDICT[o.verdict].text}</Tag>
              {c.source === "demo" && <Tag>预设示例结果，非实时 AI 分析</Tag>}
            </div>
            <p>{basis}</p>
          </div>
          <div><span className="big">{o.value ?? "—"}</span><span className="muted"> / 100</span></div>
        </div>
        <p className="muted">{a.summary}</p>
        <p className="note">评分覆盖了 {Math.round(o.coverage * 100)}% 的能力权重，简历未体现的部分不计分。结论仅供参考，由面试团队决定。</p>
        {children}
      </section>
      <section className="panel">
        <h2>三方会怎么看这个人</h2>
        <div className="grid3">
          {views.map((v) => (
            <div className="view" key={v.role}>
              <div className="row between"><span className="role">{v.name}</span><Tag cls={VERDICT[v.verdict].cls}>{VERDICT[v.verdict].text}</Tag></div>
              <div><span className="big">{v.value ?? "—"}</span></div>
              <div className="bar"><i style={{ width: `${v.value ?? 0}%` }} /></div>
            </div>
          ))}
        </div>
        {gap && <p className="gap">{gap}</p>}
        <p className="note">各方视角按其最初填写的看重程度和要求计算，已放弃的要求除外。</p>
      </section>
      <div className="grid2">
        <section className="panel"><h2>合适的地方</h2><List items={good} empty="暂时没有明确依据" /></section>
        <section className="panel"><h2>不合适的地方</h2><List items={bad} empty="没有发现明确的不符合项" /></section>
      </div>
      <section className="panel"><h2>面试要问清楚</h2><List items={asks} empty="没有需要额外核实的问题" /></section>
      <section className="panel">
        <h2>逐条依据</h2>
        <div>
          {reqs.map((r) => {
            const x = a.reqs[r.id];
            const [text, cls] = reqTag(r, x.status);
            return (
              <div className="item" key={r.id}>
                <div className="row between"><span>{r.text} <span className="note">{TYPES[r.type]}</span></span><Tag cls={cls}>{text}</Tag></div>
                {x.quote && <blockquote>{x.quote}</blockquote>}
              </div>
            );
          })}
        </div>
        <h3>能力评分</h3>
        <div>
          {DIMS.map((d) => {
            const x = a.dims[d.id];
            return (
              <div className="item" key={d.id}>
                <div className="row between"><span>{d.name} <span className="note">统一看重程度 {std.weights[d.id]}</span></span><Tag>{x.score === null ? "简历未体现" : `${x.score} / 4`}</Tag></div>
                {x.quote && <blockquote>{x.quote}</blockquote>}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
