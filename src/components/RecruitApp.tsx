"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { demos } from "@/content";
import { useCopy, useLocale } from "@/content/CopyProvider";
import { buildStandard, emptyState, hasCriteria, newId, newNeed, restoreState, upgradeState, type State } from "@/lib/core";
import type { Settings } from "@/lib/services";
import { Logo } from "./brand/Logo";
import { FormStep } from "./FormStep";
import { HistoryView } from "./HistoryView";
import { Home } from "./Home";
import { JobStep } from "./JobStep";
import { MatchStep } from "./MatchStep";
import { PRESETS, SettingsDialog } from "./SettingsDialog";
import { ConfirmProvider, useConfirm, type Update } from "./ui";

// The key predates later formats; the version number inside tells the formats apart.
const STORE = "recruit-align-v1";
const STORE_AI = `${STORE}-ai`;
type Screen = "home" | "job" | "needs" | "people" | "history";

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

export function RecruitApp() {
  return <ConfirmProvider><App /></ConfirmProvider>;
}

function App() {
  const t = useCopy();
  const demo = demos[useLocale()];
  const ask = useConfirm();
  const [state, setState] = useState<State>(emptyState);
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<Settings>({ baseUrl: PRESETS[0].url, model: PRESETS[0].model, key: "" });
  const [screen, setScreen] = useState<Screen>("home");
  const [busy, setBusy] = useState<string[]>([]);
  const [showSettings, setShowSettings] = useState(false);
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
    if (saved?.version === 3 || saved?.version === 4) {
      const next = upgradeState(saved);
      setState(next);
      // Resume in place on reload; a fresh visitor sees the home screen.
      if (next.job.title) setScreen(resumeAt(next));
    } else if (saved?.version === 1 || saved?.version === 2) {
      const next = restoreState(saved, t);
      setState(next);
      if (next.job.title) { setScreen("needs"); toast(t.msg.upgraded); }
    }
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
    setScreen(to);
    scrollTo(0, 0);
  };
  const replace = (next: State, to: Screen) => { setState(next); setScreen(to); scrollTo(0, 0); };

  const loadDemo = async () => {
    if (hasData && !(await ask(t.ask.demo))) return;
    const withIds = (list: typeof demo.job.needs) => list.map((n) => newNeed(n.text, n.type));
    const next = emptyState();
    next.job = { ...demo.job, needs: withIds(demo.job.needs), splitFrom: demo.job.jd };
    next.items = demo.items.map((x) => ({ ...x, id: newId() }));
    next.candidates = demo.candidates.map((c) => ({ id: newId(), name: c.name, demo: c.name, text: c.text, analysis: null, error: "" }));
    replace(next, "needs");
    toast(t.msg.demoLoaded);
  };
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
  const menu = (label: string, onClick: () => void, off = locked) => <button disabled={off} onClick={(e) => { closeMenu(e); onClick(); }}>{label}</button>;
  const steps: [Screen, boolean][] = [["job", true], ["needs", Boolean(state.job.title.trim())], ["people", Boolean(state.job.title.trim()) && hasCriteria(std)]];

  return (
    <>
      <header className="top">
        <button className="brand" disabled={locked} aria-label={`${t.name} · ${t.ui.home}`} onClick={() => go("home")}><Logo tone="light" /><span>{t.name}</span></button>
        <nav className="steps" aria-label={t.nav.stepsLabel}>
          {screen !== "home" && steps.map(([id, ok], i) => <button key={id} aria-current={screen === id ? "step" : undefined} disabled={locked || !ok} onClick={() => go(id)}>{i + 1} {t.nav.steps[i]}</button>)}
        </nav>
        <div className="top-actions">
          <button className="btn quiet" disabled={locked} aria-current={screen === "history" ? "page" : undefined} onClick={() => go("history")}>{t.nav.history}</button>
          <button className="btn quiet" onClick={() => setShowSettings(true)}>{settings.key ? t.ui.aiOn : t.ui.aiOff}</button>
          <details className="menu" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
            <summary className="btn quiet">{t.ui.more}</summary>
            <div>
              {menu(t.nav.demo, loadDemo)}{menu(t.nav.import, () => importer.current?.click())}{menu(t.nav.export, exportAll, false)}{menu(t.nav.clear, clear)}
              <a href={t.site.href} target="_blank" rel="noopener" onClick={closeMenu}>{t.site.label}</a>
            </div>
          </details>
          {/* Data lives in browser storage, so it carries over to the other language. */}
          {!locked && <a className="btn quiet" href={t.lang.href} hrefLang={t.lang.hrefLang} aria-label={t.lang.aria}>{t.lang.label}</a>}
        </div>
        <input ref={importer} type="file" hidden accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importFile(f); }} />
      </header>
      <main>
        {loaded && screen === "home" && <Home hasData={hasData} onStart={() => go(resumeAt(state))} />}
        {screen === "job" && <JobStep {...{ state, settings, update, toast }} onNext={() => go("needs")} onHome={() => go("home")} />}
        {screen === "needs" && <FormStep {...{ state, update, toast }} onNext={() => go("people")} onBack={() => go("job")} />}
        {screen === "people" && <MatchStep {...{ state, std, settings, update, toast, busy, setBusy }} onSettings={() => setShowSettings(true)} onBack={() => go("needs")} />}
        {screen === "history" && <HistoryView toast={toast} onBack={() => go(hasData ? resumeAt(state) : "home")} />}
      </main>
      <div ref={toastBox} className="toast" role="status" popover="manual">{message}</div>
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
