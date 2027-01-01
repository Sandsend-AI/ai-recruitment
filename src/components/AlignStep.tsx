import { useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { alignMessages, DIMS, ROLES, type DimId, type NumField, type Requirement, type ReqType, type RoleId, type Standard } from "@/lib/core";
import { chat, type Settings } from "@/lib/services";
import { GuideBar, Rise, Tag, toNumber, type StepProps } from "./ui";

interface Props extends StepProps {
  std: Standard;
  settings: Settings;
  onMatch: () => void;
  onBack: () => void;
}

type Item = { kind: "r"; id: string } | { kind: "w"; id: DimId } | { kind: "n"; id: NumField };
const TYPE_ORDER: ReqType[] = ["must", "plus", "veto", "drop"];
const NUMBERS: NumField[] = ["budget", "weeks"];
const same = (a: Item, b: Item) => a.kind === b.kind && a.id === b.id;
const reqOf = (std: Standard, id: string) => std.requirements.find((r) => r.id === id)!;

// Shared or purely nice-to-have requirements with clear wording never needed a discussion.
const needsTalk = (r: Requirement) => Boolean(r.question) || !(r.agreed || Object.values(r.asks).every((k) => k === "plus"));

function agenda(std: Standard): Item[] {
  return [
    ...std.requirements.filter(needsTalk).map((r): Item => ({ kind: "r", id: r.id })),
    ...std.weightGaps.map((id): Item => ({ kind: "w", id })),
    ...NUMBERS.filter((id) => std[id].gap).map((id): Item => ({ kind: "n", id })),
  ];
}

function isSettled(std: Standard, item: Item) {
  if (item.kind === "r") return reqOf(std, item.id).resolved;
  if (item.kind === "w") return !std.weightGaps.includes(item.id) || std.resolvedWeights.includes(item.id);
  return std[item.id].resolved;
}

function settle(std: Standard, item: Item) {
  if (item.kind === "r") reqOf(std, item.id).resolved = true;
  else if (item.kind === "w") { if (!std.resolvedWeights.includes(item.id)) std.resolvedWeights.push(item.id); }
  else std[item.id].resolved = true;
}

export function AlignStep({ state, std, settings, update, toast, onMatch, onBack }: Props) {
  const t = useCopy();
  const a = t.align;
  const items = agenda(std);
  const open = items.filter((i) => !isSettled(std, i));
  const settled = items.length - open.length;
  const [current, setCurrent] = useState<Item | null>(open[0] ?? null);
  const [checking, setChecking] = useState(false);
  const item = std.confirmed ? null : current;
  const edit = (fn: (standard: Standard) => void) => update((s) => { if (s.standard) fn(s.standard); });
  const show = (next: Item | null) => { setCurrent(next); scrollTo(0, 0); };
  const progress = 0.35 + (items.length ? settled / items.length : 1) * 0.3;

  const decide = () => {
    if (!item) return;
    if (item.kind === "r") {
      const r = reqOf(std, item.id);
      if (r.type !== "drop" && !r.text.trim()) return toast(t.msg.emptyReq);
      if (r.sensitive && r.type !== "drop" && r.text === r.origin) return toast(t.msg.rewriteReq);
    }
    edit((s) => settle(s, item));
    const at = items.findIndex((i) => same(i, item));
    const rest = [...items.slice(at + 1), ...items.slice(0, Math.max(at, 0))].filter((i) => !isSettled(std, i) && !same(i, item));
    show(rest[0] ?? null);
  };
  const acceptAll = () => {
    if (!confirm(t.msg.acceptConfirm)) return;
    // Possibly discriminatory requirements always need a human decision.
    const blocked = open.filter((i) => i.kind === "r" && reqOf(std, i.id).sensitive);
    edit((s) => open.filter((i) => !blocked.includes(i)).forEach((i) => settle(s, i)));
    show(blocked[0] ?? null);
  };
  const aiCheck = async () => {
    setChecking(true);
    try {
      const out = await chat(settings, alignMessages(state, t), t);
      const findings = (Array.isArray(out.findings) ? out.findings : []).slice(0, 5)
        .map((x: { issue?: unknown; question?: unknown }) => ({ issue: String(x?.issue || ""), question: String(x?.question || "") }));
      edit((d) => { d.aiFindings = findings; });
      if (!findings.length) toast(t.msg.noFindings);
    } catch (e) { toast((e as Error).message); }
    setChecking(false);
  };

  const goals = (
    <section className={`goals ${item ? "compact" : ""}`} aria-label={a.goals}>
      <h3>{a.goals}</h3>
      <div className="grid3">{ROLES.map((r) => <div className="goal" key={r.id}><b>{t.roles[r.id]}</b><p>{state.forms[r.id].goal}</p></div>)}</div>
    </section>
  );

  if (item) {
    return (
      <>
        <div className="row between">
          <div><h1>{a.title}</h1><p className="lead">{a.intro}</p></div>
          <button className="btn" onClick={() => show(null)}>{a.review}</button>
        </div>
        {goals}
        <div className="decide">
          <nav className="agenda" aria-label={a.progress(settled, items.length)}>
            <b>{a.progress(settled, items.length)}</b>
            {items.map((i) => {
              const ok = isSettled(std, i);
              const text = i.kind === "r" ? reqOf(std, i.id).text : i.kind === "w" ? t.dims[i.id].name : a[i.id];
              return (
                <button key={i.kind + i.id} className={`${same(i, item) ? "on" : ""} ${ok ? "ok" : ""}`} aria-current={same(i, item)} onClick={() => show(i)}><i aria-hidden="true">{ok ? "✓" : ""}</i><span>{text}</span></button>
              );
            })}
          </nav>
          <Rise key={item.kind + item.id} className="panel decision"><Decision {...{ item, std, state, edit }} /></Rise>
        </div>
        <GuideBar hint={open.length ? `${a.left(open.length)} · ${a.decideGuide}` : a.decideGuide} progress={progress} label={a.decide} onNext={decide}
          extra={open.length > 1 && <button className="btn quiet" onClick={acceptAll}>{a.acceptAll}</button>} />
      </>
    );
  }

  const row = (i: Item, label: string, value: React.ReactNode) => (
    <button key={i.kind + i.id} className="std-row" disabled={std.confirmed} onClick={() => show(i)}>
      <span>{label}</span><span className="row">{!isSettled(std, i) && <Tag cls="warn">{a.open}</Tag>}{value}</span>
    </button>
  );
  return (
    <>
      <Rise>
        <p className="kicker">{state.job.title}</p>
        <h1>{std.confirmed ? a.locked : open.length ? a.left(open.length) : a.done}</h1>
        <p className="lead">{std.confirmed ? a.lockedIntro : a.doneIntro}</p>
      </Rise>
      {goals}
      <div className="grid2">
        <section className="panel">
          <h2>{a.reqs}</h2>
          {TYPE_ORDER.map((type) => {
            const list = std.requirements.filter((r) => r.type === type);
            if (type === "drop" && !list.length) return null;
            return (
              <div key={type}><h3 className={`type-${type}`}>{t.types[type]}</h3>
                {list.length ? list.map((r) => row({ kind: "r", id: r.id }, r.text, null)) : <p className="note">{a.none}</p>}
              </div>
            );
          })}
        </section>
        <section className="panel">
          <h2>{a.abilities}</h2>
          <div>{[...DIMS].sort((x, y) => std.weights[y.id] - std.weights[x.id]).map((d) => row({ kind: "w", id: d.id }, t.dims[d.id].name,
            <span className="pips" role="img" aria-label={`${std.weights[d.id]} / 5`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= std.weights[d.id] ? "on" : ""} />)}</span>))}</div>
          <h2>{a.terms}</h2>
          <div>{NUMBERS.map((k) => row({ kind: "n", id: k }, a[k], <b>{std[k].value === "" ? a.blank : `${std[k].value} ${k === "budget" ? a.budgetUnit : a.weeksUnit}`}</b>))}</div>
        </section>
      </div>
      <section className="panel">
        <div className="row between">
          <div><h3>{a.ai}</h3><p className="note">{a.aiHint}</p></div>
          <button className="btn" disabled={checking} onClick={aiCheck}>{checking ? a.aiBusy : a.aiRun}</button>
        </div>
        {std.aiFindings.length > 0 && <ul>{std.aiFindings.map((x, i) => <li key={i}>{x.issue}<br /><span className="question">{x.question}</span></li>)}</ul>}
      </section>
      {std.confirmed
        ? <GuideBar hint={a.lockedGuide} progress={0.66} label={a.next} onNext={onMatch} extra={<button className="btn quiet" onClick={() => { setCurrent(null); edit((s) => { s.confirmed = false; }); }}>{a.unlock}</button>} />
        : open.length
          ? <GuideBar hint={a.left(open.length)} progress={progress} back={{ label: t.ui.back, onClick: onBack }} label={a.resume} onNext={() => show(open[0])} />
          : <GuideBar hint={a.lockGuide} progress={0.65} back={{ label: t.ui.back, onClick: onBack }} label={a.lock} onNext={() => { edit((s) => { s.confirmed = true; }); onMatch(); }} />}
    </>
  );
}

function Decision({ item, std, state, edit }: { item: Item; std: Standard; state: StepProps["state"]; edit: (fn: (s: Standard) => void) => void }) {
  const t = useCopy();
  const a = t.align;

  if (item.kind === "w") {
    const { id } = item;
    const tallest = Math.max(...[1, 2, 3, 4, 5].map((n) => ROLES.filter((r) => state.forms[r.id].weights[id] === n).length));
    return (
      <>
        <h2>{a.weightQ(t.dims[id].name)}</h2><p className="muted">{t.dims[id].hint}<br />{a.weightHint}</p>
        <div className="track" role="group" aria-label={t.dims[id].name}>
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n}>
              <div className="voters" style={{ height: tallest * 32 }}>{ROLES.filter((r) => state.forms[r.id].weights[id] === n).map((r) => <span key={r.id}>{t.roles[r.id]}</span>)}</div>
              <button aria-pressed={std.weights[id] === n} className={std.weights[id] === n ? "on" : ""} onClick={() => edit((s) => { s.weights[id] = n; })}>{n}</button>
              <small>{t.form.levels[n - 1]}</small>
            </div>
          ))}
        </div>
      </>
    );
  }

  if (item.kind === "n") {
    const { id } = item;
    const unit = id === "budget" ? a.budgetUnit : a.weeksUnit;
    return (
      <>
        <h2>{id === "budget" ? a.budgetQ : a.weeksQ}</h2><p className="muted">{a.numHint}</p>
        <div className="grid3">
          {ROLES.map((r) => {
            const v = state.forms[r.id][id];
            const on = v !== "" && std[id].value === v;
            return (
              <button key={r.id} className={`option ${on ? "on" : ""}`} aria-pressed={on} disabled={v === ""} onClick={() => edit((s) => { s[id].value = v; })}>
                <small>{t.roles[r.id]}</small><b className="figure">{v === "" ? a.blank : v}</b><small>{v !== "" && unit}</small>
              </button>
            );
          })}
        </div>
        <label><span>{a[id]} ({unit})</span><input className="large" type="number" min={0} value={std[id].value} onChange={(e) => { const v = toNumber(e.target.value); edit((s) => { s[id].value = v; }); }} /></label>
      </>
    );
  }

  const r = reqOf(std, item.id);
  return (
    <>
      <h2>{a.reqQ}</h2>
      <div className="row">{(Object.entries(r.asks) as [RoleId, ReqType][]).map(([id, type]) => <Tag key={id}>{a.askedBy(t.roles[id], t.types[type])}</Tag>)}</div>
      <label><span>{a.reqText}</span><input className="large" value={r.text} onChange={(e) => { const v = e.target.value; edit((s) => { reqOf(s, r.id).text = v; }); }} /></label>
      {r.question ? <p className="alert">{t.questions[r.question] ?? r.question}</p> : <p className="muted">{r.agreed ? a.reqShared : a.reqHint}</p>}
      <div className="options" role="group" aria-label={a.reqQ}>
        {TYPE_ORDER.map((type) => (
          <button key={type} className={`option ${r.type === type ? "on" : ""}`} aria-pressed={r.type === type} onClick={() => edit((s) => { reqOf(s, r.id).type = type; })}><b>{t.types[type]}</b><small>{a.typeHint[type]}</small></button>
        ))}
      </div>
    </>
  );
}
