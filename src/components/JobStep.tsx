import { useEffect, useRef, useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { isSensitive, splitJd, type Job } from "@/lib/core";
import { splitJdWithAi, type Settings } from "@/lib/services";
import { ActionBar, Hourglass, NumInput, type StepProps } from "./ui";

/** The pasted text is the only place to edit requirements; the conditions used for scoring are read from it. */
export function JobStep({ state, settings, update, toast, onNext, onHome }: StepProps & { settings: Settings; onNext: () => void; onHome: () => void }) {
  const t = useCopy();
  const j = t.job;
  const { job } = state;
  const [reading, setReading] = useState(false);
  const [missing, setMissing] = useState(false);
  const title = useRef<HTMLInputElement>(null);
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const edit = (fn: (job: Job) => void) => update((s) => fn(s.job));
  const noTitle = missing && !job.title.trim();
  const unfair = job.needs.filter((n) => isSensitive(n.text)).map((n) => n.text);

  const next = async () => {
    if (!job.title.trim()) { setMissing(true); title.current?.focus(); return; }
    const { jd } = job;
    if (jd !== job.splitFrom) {
      // Typing already split the text by line; AI also copes with long paragraphs.
      let needs = splitJd(jd);
      if (settings.key && jd.trim()) {
        setReading(true);
        try { needs = await splitJdWithAi(settings, job.title, jd, t); } catch (e) { if (here.current) toast(t.msg.splitOffline((e as Error).message)); }
        if (!here.current) return;
        setReading(false);
      }
      edit((x) => { x.needs = needs; x.splitFrom = jd; });
    }
    onNext();
  };

  return (
    <>
      <h1>{j.title}</h1>
      <div className="job">
        <label>{j.name}
          <input ref={title} value={job.title} placeholder={j.nameHint} maxLength={200} aria-invalid={noTitle} onChange={(e) => edit((x) => { x.title = e.target.value; })} />
          {noTitle && <span className="bad" role="alert">{t.msg.needJob}</span>}
        </label>
        {(["budget", "weeks"] as const).map((k) => <label key={k}>{j[k]}<NumInput field={k} value={job[k]} onChange={(v) => edit((x) => { x[k] = v; })} /></label>)}
        <div className="job-text">
          <label htmlFor="jd">{j.jd}</label>
          <p className="muted" id="jd-hint">{j.jdHint}</p>
          <div className="wait-box">
          <textarea id="jd" aria-describedby="jd-hint" rows={12} value={job.jd} maxLength={20000} readOnly={reading}
            onChange={(e) => edit((x) => { x.jd = e.target.value; x.needs = splitJd(x.jd); })} />
          {reading && <p className="waiting" role="status"><Hourglass />{j.reading}</p>}
          </div>
          {unfair.length > 0 && <p className="warn" role="status">{j.unfair(unfair)}</p>}
        </div>
      </div>
      <ActionBar step={1} back={{ label: t.ui.home, onClick: onHome }} hint={j.doing} label={j.next} busy={reading} onNext={next} />
    </>
  );
}
