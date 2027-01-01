import { useState } from "react";
import { alignMessages, DIMS, pendingCount, roleName, ROLES, TYPES, type Requirement, type ReqType, type RoleId, type Standard } from "@/lib/core";
import { chat, type Settings } from "@/lib/services";
import { Scale, Tag, toNumber, type StepProps } from "./ui";

interface Props extends StepProps {
  std: Standard;
  settings: Settings;
  onMatch: () => void;
}

const NUMBERS = [
  { key: "budget", label: "月薪上限（千元）" },
  { key: "weeks", label: "最晚到岗（周）" },
] as const;

export function AlignStep({ state, std, settings, update, toast, onMatch }: Props) {
  const [checking, setChecking] = useState(false);
  const left = pendingCount(std);
  const lock = std.confirmed;
  const edit = (fn: (standard: Standard) => void) => update((s) => { if (s.standard) fn(s.standard); });
  const editReq = (id: string, fn: (r: Requirement) => void) => edit((d) => fn(d.requirements.find((r) => r.id === id)!));

  const confirmReq = (r: Requirement) => {
    if (r.type !== "drop" && !r.text.trim()) return toast("要求内容不能为空");
    if (r.sensitive && r.type !== "drop" && r.text === r.origin) return toast("请先改写这条要求，或选择“不采用”");
    editReq(r.id, (x) => { x.resolved = true; });
  };
  const aiCheck = async () => {
    setChecking(true);
    try {
      const out = await chat(settings, alignMessages(state));
      const findings = (Array.isArray(out.findings) ? out.findings : []).slice(0, 5)
        .map((x: { issue?: unknown; question?: unknown }) => ({ issue: String(x?.issue || ""), question: String(x?.question || "") }));
      edit((d) => { d.aiFindings = findings; });
      if (!findings.length) toast("没有发现其他矛盾");
    } catch (e) {
      toast((e as Error).message);
    }
    setChecking(false);
  };
  const confirmButton = (ok: boolean, onClick: () => void) =>
    ok ? <Tag cls="good">已确认</Tag> : <button className="btn small" disabled={lock} onClick={onClick}>确认</button>;
  const gapTag = (gap: boolean) => (gap ? <Tag cls="warn">有分歧</Tag> : <Tag cls="good">基本一致</Tag>);

  return (
    <>
      <div className="head">
        <h1>{lock ? "统一招聘标准已确认" : left ? `还有 ${left} 处需要三方商定` : "分歧都已处理，可以确认标准"}</h1>
        <p className="muted">{state.job.title}{state.job.context && ` · ${state.job.context}`}</p>
      </div>
      <section className="grid3">
        {ROLES.map((r) => (
          <div className="panel" key={r.id}><h3>{r.name}最想解决的问题</h3><p>{state.forms[r.id].goal}</p></div>
        ))}
      </section>
      <section className="panel">
        <div>
          <h2>看重程度与条件</h2>
          <p className="note">看重程度相差 2 分及以上算作分歧。“统一标准”先取中间值，请商量后调整。</p>
        </div>
        <div className="scroll">
          <table>
            <thead><tr><th>项目</th>{ROLES.map((r) => <th key={r.id}>{r.name}</th>)}<th>状态</th><th>统一标准</th><th /></tr></thead>
            <tbody>
              {DIMS.map((d) => {
                const gap = std.weightGaps.includes(d.id);
                const ok = !gap || std.resolvedWeights.includes(d.id);
                return (
                  <tr key={d.id} className={ok ? "" : "open"}>
                    <td>{d.name}</td>
                    {ROLES.map((r) => <td className="num" key={r.id}>{state.forms[r.id].weights[d.id]}</td>)}
                    <td>{gapTag(gap)}</td>
                    <td>{lock ? <b>{std.weights[d.id]}</b> : <Scale label={`${d.name}统一标准`} value={std.weights[d.id]} onChange={(n) => edit((s) => { s.weights[d.id] = n; })} />}</td>
                    <td>{gap && confirmButton(ok, () => edit((s) => { s.resolvedWeights.push(d.id); }))}</td>
                  </tr>
                );
              })}
              {NUMBERS.map(({ key, label }) => (
                <tr key={key} className={std[key].resolved ? "" : "open"}>
                  <td>{label}</td>
                  {ROLES.map((r) => <td className="num" key={r.id}>{state.forms[r.id][key] === "" ? "未填" : state.forms[r.id][key]}</td>)}
                  <td>{gapTag(std[key].gap)}</td>
                  <td><input type="number" min={0} aria-label={`${label}统一标准`} disabled={lock} value={std[key].value} onChange={(e) => { const v = toNumber(e.target.value); edit((s) => { s[key].value = v; }); }} /></td>
                  <td>{std[key].gap && confirmButton(std[key].resolved, () => edit((s) => { s[key].resolved = true; }))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <div>
          <h2>具体要求</h2>
          <p className="note">只有一方提出的硬性要求，需要大家决定保留、降为加分项，还是不采用。</p>
        </div>
        <div>
          {!std.requirements.length && <p className="muted">三方都没有填写具体要求。</p>}
          {std.requirements.map((r) => (
            <div className="req" key={r.id}>
              <input aria-label="要求内容" disabled={lock} value={r.text} onChange={(e) => { const v = e.target.value; editReq(r.id, (x) => { x.text = v; }); }} />
              <select aria-label="要求类型" disabled={lock} value={r.type} onChange={(e) => { const v = e.target.value as ReqType; editReq(r.id, (x) => { x.type = v; }); }}>
                {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              {confirmButton(r.resolved, () => confirmReq(r))}
              <div className="meta">
                {(Object.entries(r.asks) as [RoleId, ReqType][]).map(([id, t]) => <span key={id}><b>{roleName(id)}</b>：{TYPES[t]}</span>)}
                {r.agreed ? <Tag cls="good">多方共识</Tag> : <Tag>未形成共识</Tag>}
                {r.question && !r.resolved && <span className="question">{r.question}</span>}
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="panel">
        <div className="row between">
          <div>
            <h2>AI 补充检查</h2>
            <p className="note">可选。找出文字里隐含的矛盾，会把三方期望发送给 AI 服务商。</p>
          </div>
          <button className="btn" disabled={checking} onClick={aiCheck}>{checking ? "检查中…" : "开始检查"}</button>
        </div>
        {std.aiFindings.length > 0 && (
          <ul>{std.aiFindings.map((x, i) => <li key={i}>{x.issue}<br /><span className="question">{x.question}</span></li>)}</ul>
        )}
      </section>
      <div className="row end">
        {lock ? (
          <>
            <button className="btn" onClick={() => edit((s) => { s.confirmed = false; })}>修改标准</button>
            <button className="btn primary" onClick={onMatch}>去匹配简历</button>
          </>
        ) : (
          <button className="btn primary" disabled={left > 0} onClick={() => { edit((s) => { s.confirmed = true; }); onMatch(); }}>确认统一标准</button>
        )}
      </div>
    </>
  );
}
