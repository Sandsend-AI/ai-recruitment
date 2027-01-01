"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { allSubmitted, buildStandard, cleanForm, emptyState, roleName, ROLES, type RoleId, type State } from "@/lib/core";
import * as demo from "@/lib/demo";
import type { Settings } from "@/lib/services";
import { AlignStep } from "./AlignStep";
import { Logo } from "./brand/Logo";
import { FormStep } from "./FormStep";
import { MatchStep, newId } from "./MatchStep";
import { PRESETS, SettingsDialog } from "./SettingsDialog";
import type { Update } from "./ui";

const STORE = "recruit-align-v1";
const STORE_AI = `${STORE}-ai`;
const STEPS = ["填写期望", "对齐标准", "简历匹配"];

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
  const [state, setState] = useState<State>(emptyState);
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<Settings>({ baseUrl: PRESETS[0].url, model: PRESETS[0].model, key: "" });
  const [step, setStep] = useState(1);
  const [role, setRole] = useState<RoleId>("boss");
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
      if (saved.standard) setStep(saved.standard.confirmed ? 3 : 2);
    }
    const ai = readJson(sessionStorage, STORE_AI);
    if (ai) setSettings((s) => ({ ...s, ...ai }));
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { toast("浏览器存储空间不足，请导出后清理部分简历"); }
  }, [state, loaded, toast]);

  const ready = allSubmitted(state);
  const std = state.standard;
  const hasData = Boolean(state.job.title || state.candidates.length || ROLES.some((r) => state.forms[r.id].submitted || state.forms[r.id].goal));
  const go = (n: number) => {
    if (n === 2) update((s) => { s.standard ??= buildStandard(s); });
    setStep(n);
    scrollTo(0, 0);
  };
  const replace = (next: State, nextStep: number) => { setState(next); setStep(nextStep); setRole("boss"); scrollTo(0, 0); };

  const loadDemo = () => {
    if (hasData && !confirm("加载示例会覆盖当前内容，继续吗？")) return;
    const next = emptyState();
    next.job = { ...demo.job };
    next.forms = structuredClone(demo.forms);
    next.candidates = demo.candidates.map((c) => ({ id: newId(), name: c.name, demo: c.name, text: c.text, analysis: null, error: "" }));
    next.standard = buildStandard(next);
    replace(next, 2);
    toast("已加载虚构示例，请先处理三方分歧");
  };
  const clear = () => {
    if (!confirm("将删除本机保存的期望、简历和分析结果，无法恢复。继续吗？")) return;
    replace(emptyState(), 1);
  };
  const exportAll = () => {
    if (!ready) return toast("三方都提交后才能导出全部内容，可先导出单份期望");
    download(`招聘对齐-${state.job.title}.json`, { kind: "recruit-project", state });
  };
  const importFile = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (data?.kind === "recruit-role" && ROLES.some((r) => r.id === data.role)) {
        const id = data.role as RoleId;
        const title = String(data.job?.title || "");
        if (title && state.job.title && title !== state.job.title && !confirm(`这份期望对应的岗位是“${title}”，与当前岗位不同。仍要导入吗？`)) return;
        update((s) => {
          if (!s.job.title) s.job = { title, context: String(data.job?.context || "") };
          s.forms[id] = { ...cleanForm(data.form), submitted: true };
          s.standard = null;
        });
        setRole(id); setStep(1);
        toast(`已导入${roleName(id)}的期望`);
      } else if (data?.kind === "recruit-project" && data.state?.version === 1) {
        if (hasData && !confirm("导入会覆盖当前内容，继续吗？")) return;
        // Agreed standards and analyses are rebuilt rather than trusted from a file.
        const next = emptyState();
        next.job = { title: String(data.state.job?.title || ""), context: String(data.state.job?.context || "") };
        for (const r of ROLES) next.forms[r.id] = cleanForm(data.state.forms?.[r.id]);
        next.candidates = (Array.isArray(data.state.candidates) ? data.state.candidates : []).map((c: Record<string, unknown>) => ({
          id: newId(), name: String(c.name || "未命名"), text: String(c.text || ""), demo: c.demo ? String(c.demo) : undefined, analysis: null, error: "",
        }));
        replace(next, 1);
        toast("已导入，请重新确认统一标准");
      } else toast("导入失败：不是本工具导出的文件");
    } catch { toast("导入失败：文件内容不正确"); }
  };

  const locked = busy.length > 0;
  return (
    <>
      <header className="top">
        <div className="brand"><Logo /><span>招聘对齐助手</span></div>
        <nav id="steps" aria-label="流程步骤">
          {STEPS.map((name, i) => {
            const n = i + 1;
            return (
              <button key={name} className={step === n ? "on" : ""} aria-current={step === n ? "step" : undefined} disabled={locked || (n === 2 && !ready) || (n === 3 && !std?.confirmed)} onClick={() => go(n)}>{n}. {name}</button>
            );
          })}
        </nav>
        <div className="top-actions">
          <button className="btn" disabled={locked} onClick={loadDemo}>加载示例</button>
          <button className="btn" disabled={locked} onClick={() => importer.current?.click()}>导入</button>
          <button className="btn" onClick={exportAll}>导出</button>
          <button className="btn" disabled={locked} onClick={clear}>清空</button>
          <button className="btn outline" onClick={() => setShowSettings(true)}>AI 设置</button>
        </div>
        <input ref={importer} type="file" hidden accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importFile(f); }} />
      </header>
      <main>
        {loaded && step === 1 && (
          <FormStep {...{ state, update, toast, role, setRole }} onAlign={() => go(2)}
            onExportRole={() => download(`期望-${roleName(role)}.json`, { kind: "recruit-role", role, job: state.job, form: state.forms[role] })} />
        )}
        {loaded && step === 2 && std && <AlignStep {...{ state, std, settings, update, toast }} onMatch={() => go(3)} />}
        {loaded && step === 3 && std && <MatchStep {...{ state, std, settings, update, toast, busy, setBusy }} />}
      </main>
      <div id="toast" role="status" aria-live="polite" className={message ? "show" : ""}>{message}</div>
      {showSettings && (
        <SettingsDialog value={settings} onClose={() => setShowSettings(false)} onSave={(s) => {
          setSettings(s);
          sessionStorage.setItem(STORE_AI, JSON.stringify(s));
          setShowSettings(false);
          toast("AI 设置已保存");
        }} />
      )}
    </>
  );
}
