import { useEffect, useRef, useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { chat, type Settings } from "@/lib/services";

// Only providers whose endpoints allow direct browser calls (CORS) are listed.
export const PRESETS = [
  { id: "deepseek", url: "https://api.deepseek.com", model: "deepseek-flash" },
  { id: "qwen", url: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus" },
  { id: "kimi", url: "https://api.moonshot.cn/v1", model: "" },
  { id: "other", url: "", model: "" },
] as const;

export function SettingsDialog({ value, onSave, onClose }: { value: Settings; onSave: (s: Settings) => void; onClose: () => void }) {
  const t = useCopy();
  const s = t.settings;
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Settings>(value);
  const [result, setResult] = useState("");
  const [testing, setTesting] = useState(false);
  const found = PRESETS.findIndex((p) => p.url === draft.baseUrl);

  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  const clean = (): Settings => ({ baseUrl: draft.baseUrl.trim(), model: draft.model.trim(), key: draft.key.trim() });
  const test = async () => {
    setTesting(true); setResult(s.connecting);
    try {
      await chat(clean(), [{ role: "user", content: '只输出这个 JSON：{"ok":true}' }], t);
      setResult(s.connected);
    } catch (e) { setResult((e as Error).message); }
    setTesting(false);
  };

  return (
    <dialog ref={dialog} aria-labelledby="settings-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(clean()); }}>
        <h2 id="settings-title">{t.nav.settings}</h2>
        <label>{s.provider}
          <select value={found < 0 ? PRESETS.length - 1 : found} onChange={(e) => { const p = PRESETS[Number(e.target.value)]; setDraft({ ...draft, baseUrl: p.url, model: p.model }); }}>
            {PRESETS.map((p, i) => <option key={p.id} value={i}>{s.presets[p.id]}</option>)}
          </select>
        </label>
        <label>{s.url}<input autoComplete="off" value={draft.baseUrl} onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })} /></label>
        <label>{s.model}<input autoComplete="off" placeholder={s.modelHint} value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} /></label>
        <label>API Key<input type="password" autoComplete="off" value={draft.key} onChange={(e) => setDraft({ ...draft, key: e.target.value })} /></label>
        <p className="note">{s.note}</p>
        {result && <p className="note" role="status">{result}</p>}
        <div className="row end">
          <button type="button" className="btn quiet" onClick={onClose}>{s.cancel}</button>
          <button type="button" className="btn" disabled={testing} onClick={test}>{s.test}</button>
          <button className="btn primary">{s.save}</button>
        </div>
      </form>
    </dialog>
  );
}
