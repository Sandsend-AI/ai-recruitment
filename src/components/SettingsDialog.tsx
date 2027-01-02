import { useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { chat, type Settings } from "@/lib/services";
import { Select } from "./Select";
import { useModal } from "./ui";

// Only providers whose endpoints allow direct browser calls (CORS) are listed. The first one is the default.
export const PRESETS = [
  { id: "qwen", url: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "deepseek-v4.1-flash" },
  { id: "deepseek", url: "https://api.deepseek.com", model: "deepseek-flash" },
  { id: "kimi", url: "https://api.moonshot.cn/v1", model: "" },
  { id: "other", url: "", model: "" },
] as const;

/** The key can be typed or pasted in, but not taken out. */
const block = (e: React.SyntheticEvent) => e.preventDefault();

export function SettingsDialog({ value, onSave, onClose }: { value: Settings; onSave: (s: Settings) => void; onClose: () => void }) {
  const t = useCopy();
  const s = t.settings;
  const dialog = useModal();
  const [draft, setDraft] = useState<Settings>(value);
  const [result, setResult] = useState("");
  const [testing, setTesting] = useState(false);
  const found = PRESETS.findIndex((p) => p.url === draft.baseUrl);
  const provider = found < 0 ? PRESETS.length - 1 : found;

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
      <form className="fields" onSubmit={(e) => { e.preventDefault(); onSave(clean()); }}>
        <h2 id="settings-title">{t.nav.settings}</h2>
        <label>{s.provider}
          <Select label={s.provider} value={PRESETS[provider].id} options={PRESETS.map((p) => [p.id, s.presets[p.id]])}
            onChange={(id) => { const p = PRESETS.find((x) => x.id === id)!; setDraft({ ...draft, baseUrl: p.url, model: p.model }); }} />
        </label>
        {PRESETS[provider].id === "other" && <label>{s.url}<input autoComplete="off" value={draft.baseUrl} onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })} /></label>}
        <label>API Key<input type="password" autoComplete="off" onCopy={block} onCut={block} onDragStart={block} value={draft.key} onChange={(e) => setDraft({ ...draft, key: e.target.value })} /></label>
        <label>{s.model}<input autoComplete="off" placeholder={s.modelHint} value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} /></label>
        <small>{s.note}</small>
        {result && <p role="status">{result}</p>}
        <div className="row end">
          <button type="button" className="btn quiet" onClick={onClose}>{t.ui.cancel}</button>
          <button type="button" className="btn" disabled={testing} onClick={test}>{s.test}</button>
          <button className="btn primary">{s.save}</button>
        </div>
      </form>
    </dialog>
  );
}
