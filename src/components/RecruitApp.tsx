"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { buildStandard, emptyState, hasCriteria, isStale, restoreState, upgradeState, type State } from "@/lib/core";
import type { Settings } from "@/lib/services";
import { pathOf, screenAt, type Screen } from "@/lib/views";
import { Logo } from "./brand/Logo";
import { FormStep } from "./FormStep";
import { HistoryView } from "./HistoryView";
import { Arrow, Footer, Home } from "./Home";
import { JobStep } from "./JobStep";
import { MatchStep } from "./MatchStep";
import { SampleDialog } from "./SampleDialog";
import { PRESETS, SettingsDialog } from "./SettingsDialog";
import { ConfirmProvider, useConfirm, type Update } from "./ui";

// The key predates later formats; the version number inside tells the formats apart.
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

/** Where to pick up again. */
const resumeAt = (s: State): Screen => (s.candidates.length && hasCriteria(buildStandard(s)) ? "people" : s.job.title ? "needs" : "job");

/** Later steps need the earlier ones; an address typed too early lands on the step that is missing. */
function reachable(to: Screen, s: State): Screen {
  if ((to === "needs" || to === "people") && !s.job.title.trim()) return "job";
  return to === "people" && !hasCriteria(buildStandard(s)) ? "needs" : to;
}

export function RecruitApp() {
  return <ConfirmProvider><App /></ConfirmProvider>;
}

function App() {
  const t = useCopy();
  const ask = useConfirm();
  const [state, setState] = useState<State>(emptyState);
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<Settings>({ baseUrl: PRESETS[0].url, model: PRESETS[0].model, key: "" });
  const [screen, setScreen] = useState<Screen>("home");
  const [busy, setBusy] = useState<string[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const [message, setMessage] = useState("");
  const toastBox = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const importer = useRef<HTMLInputElement>(null);

  // A popover sits above open dialogs; hiding first moves it back to the top.
  const toast = useCallback((text: string) => {
    setMessage(text);
    toastBox.current?.hidePopover?.();
    toastBox.current?.showPopover?.();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => toastBox.current?.hidePopover?.(), 4000);
  }, []);
  const update: Update = useCallback((fn) => setState((prev) => {
    const next = structuredClone(prev);
    fn(next);
    return next;
  }), []);

  // Browser storage is only available after hydration.
  useEffect(() => {
    const saved = readJson(localStorage, STORE);
    let next = emptyState();
    let to = screenAt(location.pathname);
    if (saved?.version === 3 || saved?.version === 4) next = upgradeState(saved);
    else if (saved?.version === 1 || saved?.version === 2) {
      next = restoreState(saved, t);
      if (next.job.title) { to = "needs"; toast(t.msg.upgraded); }
    }
    to = reachable(to, next);
    setState(next);
    setScreen(to);
    history.replaceState(null, "", pathOf(t.root, to));
    const ai = readJson(sessionStorage, STORE_AI);
    if (ai) setSettings((s) => ({ ...s, ...ai }));
    setLoaded(true);
  }, [t, toast]);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { toast(t.msg.storageFull); }
  }, [state, loaded, toast, t]);

  const std = useMemo(() => buildStandard(state), [state]);
  const hasData = Boolean(state.job.title || state.job.jd || state.candidates.length || state.items.length);
  const go = (to: Screen) => {
    if (to !== screen) history.pushState(null, "", pathOf(t.root, to));
    setScreen(to);
    scrollTo(0, 0);
  };
  const replace = (next: State, to: Screen) => { setState(next); go(to); };
  // The browser's back and forward buttons. While resumes are being analyzed the page stays put, like the rest of the navigation.
  useEffect(() => {
    const moved = () => {
      const to = busy.length ? screen : reachable(screenAt(location.pathname), state);
      if (to !== screenAt(location.pathname)) history[busy.length ? "pushState" : "replaceState"](null, "", pathOf(t.root, to));
      setScreen(to);
    };
    addEventListener("popstate", moved);
    return () => removeEventListener("popstate", moved);
  }, [busy, screen, state, t]);

  const clear = async () => { if (await ask(t.ask.clear)) replace(emptyState(), "home"); };
  const exportAll = () => {
    if (!hasData) return toast(t.msg.exportEmpty);
    download(t.msg.projectFile(state.job.title), { kind: "recruit-project", state });
  };
  const importFile = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (data?.kind !== "recruit-project" || ![1, 2, 3, 4].includes(data.state?.version)) return toast(t.msg.importForeign);
      const next = restoreState(data.state, t);
      if (hasData && !(await ask(t.ask.import))) return;
      replace(next, next.job.title ? "needs" : "job");
      toast(t.msg.imported);
    } catch { toast(t.msg.importBroken); }
  };

  const locked = busy.length > 0;
  const closeMenu = (e: React.MouseEvent<HTMLElement>) => { e.currentTarget.closest("details")!.open = false; };
  const menu = (label: string, onClick: () => void, off = locked, hint = "") => <button disabled={off} onClick={(e) => { closeMenu(e); onClick(); }}>{label}{hint && <small>{hint}</small>}</button>;
  const steps: [Screen, boolean][] = [["job", true], ["needs", Boolean(state.job.title.trim())], ["people", Boolean(state.job.title.trim()) && hasCriteria(std)]];
  // The job text alone is enough to go on, so requirements only count as done once HR has been past them.
  const done: Partial<Record<Screen, boolean>> = {
    job: steps[1][1],
    needs: steps[2][1] && (screen === "people" || state.items.length > 0 || state.candidates.length > 0),
    people: state.candidates.length > 0 && state.candidates.every((c) => c.analysis && !isStale(c, std)),
  };
  const home = screen === "home";
  const hiring = steps.some(([id]) => id === screen);
  const langHref = pathOf(t.lang.href, screen);
  const start = () => go(resumeAt(state));
  const startLabel = hasData ? t.home.resume : t.home.start;
  const tools = (
    <>
      <button className="btn quiet" disabled={locked} aria-current={loaded && home ? "page" : undefined} onClick={() => go("home")}>{t.nav.home}</button>
      <button className="btn quiet" disabled={locked} aria-current={screen === "history" ? "page" : undefined} onClick={() => go("history")}>{t.nav.history}</button>
      <button className="btn quiet" onClick={() => setShowSettings(true)}>{t.nav.settings}</button>
      <details className="menu" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
        <summary className="btn quiet">{t.ui.more}</summary>
        <div>
          {menu(t.nav.import, () => importer.current?.click(), locked, t.nav.importHint)}{menu(t.nav.export, exportAll, false, t.nav.exportHint)}{menu(t.nav.clear, clear)}
        </div>
      </details>
    </>
  );

  return (
    <>
      <header className="top">
        <button className="brand" disabled={locked} aria-label={`${t.name} · ${t.ui.home}`} onClick={() => go("home")}><Logo tone="light" /><span>{t.name}</span></button>
        <nav className="main-nav" aria-label={t.home.navLabel}>{tools}</nav>
        <div className="top-actions">
          {/* Data lives in browser storage, so it carries over to the other language. */}
          {!locked && <a className="btn quiet" href={langHref} hrefLang={t.lang.hrefLang} aria-label={t.lang.aria}>{t.lang.label}</a>}
          {loaded && !hiring && <button className="pill" onClick={start}>{startLabel}<Arrow /></button>}
        </div>
        <input ref={importer} type="file" hidden accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importFile(f); }} />
      </header>
      <main>
        {hiring && (
          <nav className="steps" aria-label={t.nav.stepsLabel}>
            {steps.map(([id, ok], i) => <button key={id} aria-current={screen === id ? "step" : undefined} disabled={locked || !ok} className={done[id] && screen !== id ? "done" : undefined} onClick={() => go(id)}>
              <b>{done[id] && screen !== id ? <><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 6.3 2.4 2.4 4.6-5.2" /></svg><span className="sr-only">{t.nav.stepDone}</span></> : i + 1}</b>{t.nav.steps[i]}
            </button>)}
          </nav>
        )}
        {loaded && home && <Home hasData={hasData} onStart={start} onDemo={() => setShowSample(true)} />}
        {screen === "job" && <JobStep {...{ state, settings, update, toast }} onNext={() => go("needs")} onHome={() => go("home")} />}
        {screen === "needs" && <FormStep {...{ state, update, toast }} onNext={() => go("people")} onBack={() => go("job")} />}
        {screen === "people" && <MatchStep {...{ state, std, settings, update, toast, busy, setBusy }} onSettings={() => setShowSettings(true)} onBack={() => go("needs")} />}
        {screen === "history" && <HistoryView toast={toast} />}
      </main>
      {loaded && home && <Footer start={startLabel} onStart={start} onDemo={() => setShowSample(true)} onHistory={() => go("history")} onSettings={() => setShowSettings(true)} />}
      <div ref={toastBox} className="toast" role="status" popover="manual">{message}</div>
      {showSample && <SampleDialog startLabel={startLabel} onStart={() => { setShowSample(false); start(); }} onClose={() => setShowSample(false)} />}
      {showSettings && (
        <SettingsDialog value={settings} onClose={() => setShowSettings(false)} onSave={(s) => {
          setSettings(s);
          sessionStorage.setItem(STORE_AI, JSON.stringify(s));
          setShowSettings(false);
          toast(t.msg.settingsSaved);
        }} />
      )}
    </>
  );
}
