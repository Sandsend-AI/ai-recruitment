"use client";

import { MotionConfig } from "motion/react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { demos } from "@/content";
import { useCopy, useLocale } from "@/content/CopyProvider";
import { allSubmitted, buildStandard, cleanForm, emptyState, ROLES, type RoleId, type State } from "@/lib/core";
import type { Settings } from "@/lib/services";
import { AlignStep } from "./AlignStep";
import { Logo } from "./brand/Logo";
import { FormStep } from "./FormStep";
import { DuneField } from "./fx/DuneField";
import { Home } from "./Home";
import { MatchStep, newId } from "./MatchStep";
import { PRESETS, SettingsDialog } from "./SettingsDialog";
import type { Update } from "./ui";

const STORE = "recruit-align-v1";
const STORE_AI = `${STORE}-ai`;

function readJson(storage: Storage, key: string) {
  try { return JSON.parse(storage.getItem(key) ?? "null"); } catch { return null; }
}

function download(name: string, data: unknown) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function RecruitApp() {
  const t = useCopy();
  const demo = demos[useLocale()];
  const [state, setState] = useState<State>(emptyState);
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<Settings>({ baseUrl: PRESETS[0].url, model: PRESETS[0].model, key: "" });
  // 0 is the home screen; 1-3 are the workflow steps.
  const [step, setStep] = useState(0);
  // Remounts the form after an import so it reopens on the right screen.
  const [formKey, setFormKey] = useState(0);
  const [busy, setBusy] = useState<string[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const importer = useRef<HTMLInputElement>(null);

  const toast = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 4000);
  }, []);
  const update: Update = useCallback((fn) => setState((prev) => {
    const next = structuredClone(prev);
    fn(next);
    return next;
  }), []);

  // Browser storage is only available after hydration.
  useEffect(() => {
    const saved = readJson(localStorage, STORE) as State | null;
    if (saved?.version === 1) {
      setState(saved);
      // Resume in place on reload; a fresh visitor sees the home screen.
      if (saved.standard) setStep(saved.standard.confirmed ? 3 : 2);
      else if (ROLES.some((r) => saved.forms[r.id].submitted)) setStep(1);
    }
    const ai = readJson(sessionStorage, STORE_AI);
    if (ai) setSettings((s) => ({ ...s, ...ai }));
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { toast(t.msg.storageFull); }
  }, [state, loaded, toast, t]);

  const ready = allSubmitted(state);
  const std = state.standard;
  const hasData = Boolean(state.job.title || state.candidates.length || ROLES.some((r) => state.forms[r.id].submitted || state.forms[r.id].goal));
  const go = (n: number) => {
    if (n === 2) update((s) => { s.standard ??= buildStandard(s); });
    setStep(n);
    scrollTo(0, 0);
  };
  const replace = (next: State, nextStep: number) => { setState(next); setStep(nextStep); setFormKey((k) => k + 1); scrollTo(0, 0); };

  const loadDemo = () => {
    if (hasData && !confirm(t.msg.demoConfirm)) return;
    const next = emptyState();
    next.job = { ...demo.job };
    next.forms = structuredClone(demo.forms);
    next.candidates = demo.candidates.map((c) => ({ id: newId(), name: c.name, demo: c.name, text: c.text, analysis: null, error: "" }));
    next.standard = buildStandard(next);
    replace(next, 2);
    toast(t.msg.demoLoaded);
  };
  const clear = () => {
    if (!confirm(t.msg.clearConfirm)) return;
    replace(emptyState(), 0);
  };
  const exportAll = () => {
    if (!ready) return toast(t.msg.exportEarly);
    download(t.msg.projectFile(state.job.title), { kind: "recruit-project", state });
  };
  const importFile = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (data?.kind === "recruit-role" && ROLES.some((r) => r.id === data.role)) {
        const id = data.role as RoleId;
        const title = String(data.job?.title || "");
        if (title && state.job.title && title !== state.job.title && !confirm(t.msg.jobMismatch(title))) return;
        update((s) => {
          if (!s.job.title) s.job = { title, context: String(data.job?.context || "") };
          s.forms[id] = { ...cleanForm(data.form), submitted: true };
          s.standard = null;
        });
        setFormKey((k) => k + 1); setStep(1);
        toast(t.msg.roleImported(t.roles[id]));
      } else if (data?.kind === "recruit-project" && data.state?.version === 1) {
        if (hasData && !confirm(t.msg.importConfirm)) return;
        // Agreed standards and analyses are rebuilt rather than trusted from a file.
        const next = emptyState();
        next.job = { title: String(data.state.job?.title || ""), context: String(data.state.job?.context || "") };
        for (const r of ROLES) next.forms[r.id] = cleanForm(data.state.forms?.[r.id]);
        next.candidates = (Array.isArray(data.state.candidates) ? data.state.candidates : []).map((c: Record<string, unknown>) => ({
          id: newId(), name: String(c.name || t.msg.unnamed), text: String(c.text || ""), demo: c.demo ? String(c.demo) : undefined, analysis: null, error: "",
        }));
        replace(next, 1);
        toast(t.msg.imported);
      } else toast(t.msg.importForeign);
    } catch { toast(t.msg.importBroken); }
  };

  const locked = busy.length > 0;
  const resumeStep = std ? (std.confirmed ? 3 : 2) : 1;
  const menu = (label: string, onClick: () => void, off = locked) => (
    <button disabled={off} onClick={(e) => { e.currentTarget.closest("details")!.open = false; onClick(); }}>{label}</button>
  );
  return (
    <MotionConfig reducedMotion="user">
      <div className={`backdrop ${step === 0 ? "full" : ""}`} aria-hidden="true"><DuneField /></div>
      <header className="top">
        <button className="brand" disabled={locked} aria-label={`${t.name} · ${t.ui.home}`} onClick={() => go(0)}><Logo /><span>{t.name}</span></button>
        <nav className="stepper" aria-label={t.nav.stepsLabel}>
          {t.nav.steps.map((name, i) => {
            const n = i + 1;
            const done = n === 1 ? ready : n === 2 ? Boolean(std?.confirmed) : false;
            return (
              <Fragment key={name}>
                {i > 0 && <span aria-hidden="true" />}
                <button className={`${step === n ? "on" : ""} ${done ? "done" : ""}`} aria-current={step === n ? "step" : undefined} disabled={locked || (n === 2 && !ready) || (n === 3 && !std?.confirmed)} onClick={() => go(n)}><i>{done && step !== n ? "✓" : n}</i>{name}</button>
              </Fragment>
            );
          })}
        </nav>
        <div className="top-actions">
          <button className={`btn quiet ai-state ${settings.key ? "on" : ""}`} onClick={() => setShowSettings(true)}><i aria-hidden="true" />{settings.key ? t.ui.aiOn : t.ui.aiOff}</button>
          <details className="menu" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
            <summary className="btn quiet">{t.ui.more}</summary>
            <div>{menu(t.nav.demo, loadDemo)}{menu(t.nav.import, () => importer.current?.click())}{menu(t.nav.export, exportAll, false)}{menu(t.nav.clear, clear)}<a href={t.site.href} target="_blank" rel="noopener" onClick={(e) => { e.currentTarget.closest("details")!.open = false; }}>{t.site.label} ↗</a></div>
          </details>
          {/* Data lives in browser storage, so it carries over to the other language. */}
          {!locked && <a className="btn quiet" href={t.lang.href} hrefLang={t.lang.hrefLang} aria-label={t.lang.aria}>{t.lang.label}</a>}
        </div>
        <input ref={importer} type="file" hidden accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importFile(f); }} />
      </header>
      <main>
        {loaded && step === 0 && <Home hasData={hasData} onStart={() => go(resumeStep)} onSample={loadDemo} />}
        {loaded && step === 1 && (
          <FormStep key={formKey} {...{ state, update, toast }} onAlign={() => go(2)} onHome={() => go(0)} onImport={() => importer.current?.click()}
            onExportRole={(role) => download(t.msg.roleFile(t.roles[role]), { kind: "recruit-role", role, job: state.job, form: state.forms[role] })} />
        )}
        {loaded && step === 2 && std && <AlignStep {...{ state, std, settings, update, toast }} onMatch={() => go(3)} onBack={() => go(1)} />}
        {loaded && step === 3 && std && <MatchStep {...{ state, std, settings, update, toast, busy, setBusy }} onSettings={() => setShowSettings(true)} />}
      </main>
      <div id="toast" role="status" aria-live="polite" className={message ? "show" : ""}>{message}</div>
      {showSettings && (
        <SettingsDialog value={settings} onClose={() => setShowSettings(false)} onSave={(s) => {
          setSettings(s);
          sessionStorage.setItem(STORE_AI, JSON.stringify(s));
          setShowSettings(false);
          toast(t.msg.settingsSaved);
        }} />
      )}
    </MotionConfig>
  );
}
