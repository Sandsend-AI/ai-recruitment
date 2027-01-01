import { useEffect, useRef, useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { allSubmitted, DIMS, emptyForm, lines, ROLES, type Form, type RoleId } from "@/lib/core";
import { GuideBar, Rise, Scale, Tag, toNumber, type StepProps } from "./ui";

interface Props extends StepProps {
  onAlign: () => void;
  onHome: () => void;
  onImport: () => void;
  onExportRole: (role: RoleId) => void;
}

type Page = "job" | "who" | number;
type TextKey = "goal" | "must" | "plus" | "veto";
const LAST = 4;

export function FormStep({ state, update, toast, onAlign, onHome, onImport, onExportRole }: Props) {
  const t = useCopy();
  const f = t.form;
  const [page, setPage] = useState<Page>(state.job.title.trim() ? "who" : "job");
  const [role, setRole] = useState<RoleId>("boss");
  const [handedOver, setHandedOver] = useState(false);
  // Counts failed attempts to continue, so the error can shake again each time.
  const [attempts, setAttempts] = useState(0);
  const body = useRef<HTMLDivElement>(null);

  const form = state.forms[role];
  const ready = allSubmitted(state);
  const nextRole = ROLES.find((r) => !state.forms[r.id].submitted)?.id;
  const isLastRole = ROLES.every((r) => r.id === role || state.forms[r.id].submitted);
  const problem = page === "job" && !state.job.title.trim() ? t.msg.needJob
    : page === 0 && !form.goal.trim() ? t.msg.needGoal
      : page === 1 && new Set(Object.values(form.weights)).size === 1 ? t.msg.needPriority : "";
  const flagged = attempts > 0 && problem !== "";

  useEffect(() => { body.current?.querySelector<HTMLElement>("input, textarea")?.focus({ preventScroll: true }); }, [page]);

  const go = (p: Page) => { setPage(p); setAttempts(0); scrollTo(0, 0); };
  const setForm = (fn: (form: Form) => void) => update((s) => fn(s.forms[role]));
  const start = (id: RoleId) => { setRole(id); go(0); };
  const next = () => {
    if (problem) {
      setAttempts((n) => n + 1);
      body.current?.querySelector<HTMLElement>("input, textarea")?.focus();
      return;
    }
    if (page === "job") return go("who");
    if (typeof page === "number" && page < LAST) return go(page + 1);
    update((s) => { s.forms[role].submitted = true; s.standard = null; });
    if (isLastRole) { toast(t.msg.allIn); return onAlign(); }
    setHandedOver(true);
    go("who");
  };
  const edit = (id: RoleId) => {
    if (state.standard && !confirm(t.msg.editConfirm)) return;
    update((s) => { s.forms[id].submitted = false; s.standard = null; });
    start(id);
  };
  const reset = (id: RoleId) => {
    if (!confirm(t.msg.resetConfirm)) return;
    update((s) => { s.forms[id] = emptyForm(); });
    start(id);
  };
  const onEnter = (e: React.KeyboardEvent) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) next(); };
  const error = flagged && <p key={attempts} className="field-error" role="alert">{problem}</p>;

  const area = (key: TextKey, label: string, ideas: string[], placeholder = "") => (
    <div className="field">
      <textarea aria-label={label} aria-invalid={key === "goal" && flagged} placeholder={placeholder} value={form[key]} onChange={(e) => { const v = e.target.value; setForm((x) => { x[key] = v; }); }} />
      {key === "goal" && error}
      <div className="ideas">
        <small>{t.ui.ideas}</small>
        {ideas.map((idea) => {
          const used = lines(form[key]).includes(idea);
          return (
            <button key={idea} type="button" className="chip" disabled={used} onClick={() => setForm((x) => { x[key] = x[key].trim() ? `${x[key].trimEnd()}\n${idea}` : idea; })}>{used ? "✓" : "+"} {idea}</button>
          );
        })}
      </div>
    </div>
  );

  if (page === "job") {
    return (
      <>
        <div className="focus" ref={body}>
          <Rise>
            <h1>{f.jobTitle}</h1><p className="lead">{f.jobIntro}</p>
            <div className="stack">
              <label><span>{f.job} <Tag cls="warn">{t.ui.required}</Tag></span>
                <input className="large" aria-invalid={flagged} value={state.job.title} placeholder={f.jobHint} onKeyDown={onEnter} onChange={(e) => { const v = e.target.value; update((s) => { s.job.title = v; }); }} />
                {error}
              </label>
              <label><span>{f.context} <Tag>{t.ui.optional}</Tag></span>
                <input value={state.job.context} placeholder={f.contextHint} onKeyDown={onEnter} onChange={(e) => { const v = e.target.value; update((s) => { s.job.context = v; }); }} />
              </label>
            </div>
          </Rise>
        </div>
        <GuideBar hint={f.jobGuide} progress={0.03} back={{ label: t.ui.home, onClick: onHome }} label={t.ui.next} onNext={next} />
      </>
    );
  }

  if (page === "who") {
    const handing = handedOver && nextRole;
    const count = ROLES.filter((r) => state.forms[r.id].submitted).length;
    return (
      <>
        <div className="focus wide">
          <Rise key={count}>
            <p className="kicker">{state.job.title}</p>
            <h1>{ready ? f.readyTitle : handing ? f.handTitle(t.roles[nextRole]) : f.whoTitle}</h1>
            <p className="lead">{ready ? f.readyIntro : handing ? f.handIntro(t.roles[nextRole]) : f.whoIntro}</p>
            <div className="roles">
              {ROLES.map((r) => {
                const done = state.forms[r.id].submitted;
                const turn = r.id === nextRole;
                return (
                  <div key={r.id} className={`role-card ${done ? "done" : turn ? "turn" : ""}`}>
                    <div className="row between"><span className="avatar">{done ? "✓" : t.roles[r.id].slice(0, 1)}</span>{done ? <Tag cls="good">{f.submitted}</Tag> : turn ? <Tag cls="warn">{f.yourTurn}</Tag> : <Tag>{f.todo}</Tag>}</div>
                    <h2>{t.roles[r.id]}</h2><p className="muted">{f.roleHint[r.id]}</p>
                    <div className="row">
                      {done ? (
                        <>
                          <button className="btn small" onClick={() => (ready ? edit(r.id) : reset(r.id))}>{ready ? f.edit : f.reset}</button>
                          <button className="btn small quiet" onClick={() => onExportRole(r.id)}>{f.exportOne}</button>
                        </>
                      ) : <button className="btn" onClick={() => start(r.id)}>{f.begin(t.roles[r.id])}</button>}
                    </div>
                  </div>
                );
              })}
            </div>
            {!ready && <p className="note remote">{f.remote} <button className="link" onClick={onImport}>{f.importOne}</button></p>}
          </Rise>
        </div>
        <GuideBar hint={nextRole ? f.whoGuide(t.roles[nextRole]) : f.readyIntro} progress={0.05 + count * 0.1} back={{ label: t.ui.back, onClick: () => go("job") }}
          label={nextRole ? f.begin(t.roles[nextRole]) : f.compare} onNext={() => (nextRole ? start(nextRole) : onAlign())} />
      </>
    );
  }

  const heads: [string, string, boolean][] = [
    [f.goal, f.goalHint, true], [f.weights, f.weightsHint, true], [f.must, f.mustHint, false], [f.extras, f.extrasHint, false], [f.terms, f.termsHint, false],
  ];
  const [title, intro, required] = heads[page];
  return (
    <>
      <div className={`focus ${page === 1 || page === 3 ? "wide" : ""}`} ref={body}>
        <div className="q-head">
          <span className="avatar">{t.roles[role].slice(0, 1)}</span><b>{t.roles[role]}</b><span className="muted">{t.ui.stepOf(page + 1, LAST + 1)}</span>
          <div className="segments" aria-hidden="true">{heads.map((_, i) => <i key={i} className={i < page ? "done" : i === page ? "on" : ""} />)}</div>
        </div>
        <Rise key={`${role}-${page}`}>
          <h1>{title}</h1>
          <p className="lead">{intro} <Tag cls={required ? "warn" : ""}>{required ? t.ui.required : t.ui.optional}</Tag></p>
          {page === 0 && area("goal", f.goal, f.goalIdeas, f.goalPlaceholder)}
          {page === 1 && (
            <>
              {error}
              <div className="abilities">
                {DIMS.map((d) => (
                  <div className={`ability ${form.weights[d.id] >= 4 ? "hot" : ""}`} key={d.id}>
                    <div><b>{t.dims[d.id].name}</b><small>{t.dims[d.id].hint}</small></div>
                    <div className="ability-score">
                      <Scale label={t.dims[d.id].name} value={form.weights[d.id]} onChange={(n) => setForm((x) => { x.weights[d.id] = n; })} />
                      <small>{f.levels[form.weights[d.id] - 1]}</small>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {page === 2 && area("must", f.must, f.mustIdeas)}
          {page === 3 && (
            <div className="grid2">
              {(["plus", "veto"] as const).map((k) => (
                <section className="panel" key={k}>
                  <div><h3>{f[k]}</h3><p className="note">{k === "plus" ? f.plusHint : f.vetoHint}</p></div>
                  {area(k, f[k], k === "plus" ? f.plusIdeas : f.vetoIdeas)}
                </section>
              ))}
            </div>
          )}
          {page === 4 && (
            <div className="grid2">
              {(["budget", "weeks"] as const).map((k) => (
                <label key={k}><span>{f[k]}</span>
                  <input className="large" type="number" min={0} value={form[k]} onKeyDown={onEnter} onChange={(e) => { const v = toNumber(e.target.value); setForm((x) => { x[k] = v; }); }} />
                </label>
              ))}
            </div>
          )}
        </Rise>
      </div>
      <GuideBar hint={f.guide[page]} progress={0.05 + ROLES.findIndex((r) => r.id === role) * 0.1 + page * 0.02}
        back={{ label: t.ui.back, onClick: () => go(page === 0 ? "who" : page - 1) }} label={page < LAST ? t.ui.next : isLastRole ? f.submitLast : f.submit} onNext={next} />
    </>
  );
}
