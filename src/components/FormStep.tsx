import { allSubmitted, DIMS, emptyForm, roleName, ROLES, type RoleId } from "@/lib/core";
import { Scale, Tag, toNumber, type StepProps } from "./ui";

interface Props extends StepProps {
  role: RoleId;
  setRole: (role: RoleId) => void;
  onAlign: () => void;
  onExportRole: () => void;
}

const TEXTS = [
  { key: "must", label: "必须有", hint: "一行一条，缺了就不录用" },
  { key: "plus", label: "加分项", hint: "一行一条，没有也可以" },
  { key: "veto", label: "不能接受", hint: "一行一条，出现就不录用" },
] as const;

export function FormStep({ state, update, toast, role, setRole, onAlign, onExportRole }: Props) {
  const form = state.forms[role];
  const name = roleName(role);
  const ready = allSubmitted(state);

  const submit = () => {
    if (!state.job.title.trim()) return toast("请先填写招聘岗位");
    if (!form.goal.trim()) return toast("请先写清楚最想解决的问题");
    const next = ROLES.find((r) => r.id !== role && !state.forms[r.id].submitted);
    update((s) => { s.forms[role].submitted = true; s.standard = null; });
    if (next) setRole(next.id);
    scrollTo(0, 0);
    toast(next ? `已提交，请${next.name}填写` : "三方都已提交");
  };
  const edit = () => {
    if (state.standard && !confirm("修改后，统一标准需要重新商定。继续吗？")) return;
    update((s) => { s.forms[role].submitted = false; s.standard = null; });
  };
  const reset = () => {
    if (confirm("清空后需要重新填写，继续吗？")) update((s) => { s.forms[role] = emptyForm(); });
  };

  return (
    <>
      <div className="head">
        <h1>先说清楚，到底要招什么样的人</h1>
        <p className="muted">三方各自填写，全部提交后再一起看差异。</p>
      </div>
      <section className="panel">
        <div className="grid2">
          <label>招聘岗位
            <input value={state.job.title} placeholder="例如：华东区销售负责人" onChange={(e) => { const v = e.target.value; update((s) => { s.job.title = v; }); }} />
          </label>
          <label>岗位背景
            <input value={state.job.context} placeholder="团队现状、为什么要招" onChange={(e) => { const v = e.target.value; update((s) => { s.job.context = v; }); }} />
          </label>
        </div>
      </section>
      <div className="tabs">
        {ROLES.map((r) => (
          <button key={r.id} className={`tab ${r.id === role ? "on" : ""}`} aria-pressed={r.id === role} onClick={() => setRole(r.id)}>
            <span className="role">{r.name}</span>
            {state.forms[r.id].submitted ? <Tag cls="good">已提交</Tag> : <Tag>待填写</Tag>}
          </button>
        ))}
      </div>
      {form.submitted ? (
        <section className="panel">
          <h2>{name}的期望已提交</h2>
          <p className="muted">{ready ? "三方都已提交，可以查看对比了。" : "三方都提交后才会公开内容，避免互相影响。请换下一位填写。"}</p>
          <div className="row">
            {ready ? (
              <>
                <button className="btn primary" onClick={onAlign}>查看三方对比</button>
                <button className="btn" onClick={edit}>修改这份期望</button>
              </>
            ) : <button className="btn" onClick={reset}>清空重填</button>}
            <button className="btn" onClick={onExportRole}>导出这份期望</button>
          </div>
        </section>
      ) : (
        <section className="panel">
          <h2>{name}的期望</h2>
          <label>招这个人，最想解决什么问题？<small>写希望半年内看到的结果</small>
            <textarea value={form.goal} onChange={(e) => { const v = e.target.value; update((s) => { s.forms[role].goal = v; }); }} />
          </label>
          <div>
            <h3>各项能力有多重要？</h3>
            <p className="note">1 = 不看重，5 = 非常看重。不要全部打高分。</p>
          </div>
          <div className="weights">
            {DIMS.map((d) => (
              <div className="weight" key={d.id}>
                <span>{d.name}<small>{d.hint}</small></span>
                <Scale label={d.name} value={form.weights[d.id]} onChange={(n) => update((s) => { s.forms[role].weights[d.id] = n; })} />
              </div>
            ))}
          </div>
          <div className="grid3">
            {TEXTS.map((t) => (
              <label key={t.key}>{t.label}<small>{t.hint}</small>
                <textarea value={form[t.key]} onChange={(e) => { const v = e.target.value; update((s) => { s.forms[role][t.key] = v; }); }} />
              </label>
            ))}
          </div>
          <div className="grid2">
            <label>月薪上限（千元）
              <input type="number" min={0} value={form.budget} onChange={(e) => { const v = toNumber(e.target.value); update((s) => { s.forms[role].budget = v; }); }} />
            </label>
            <label>最晚几周内到岗
              <input type="number" min={0} value={form.weeks} onChange={(e) => { const v = toNumber(e.target.value); update((s) => { s.forms[role].weeks = v; }); }} />
            </label>
          </div>
          <div className="row end"><button className="btn primary" onClick={submit}>提交{name}的期望</button></div>
        </section>
      )}
    </>
  );
}
