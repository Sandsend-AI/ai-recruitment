import { useEffect, useRef, useState } from "react";
import { chat, type Settings } from "@/lib/services";

// Only providers whose endpoints allow direct browser calls (CORS) are listed.
export const PRESETS = [
  { name: "DeepSeek", url: "https://api.deepseek.com", model: "deepseek-flash" },
  { name: "通义千问", url: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus" },
  { name: "Kimi", url: "https://api.moonshot.cn/v1", model: "" },
  { name: "其他兼容接口", url: "", model: "" },
];

export function SettingsDialog({ value, onSave, onClose }: { value: Settings; onSave: (s: Settings) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(value);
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
    setTesting(true); setResult("正在连接…");
    try {
      await chat(clean(), [{ role: "user", content: '只输出这个 JSON：{"ok":true}' }]);
      setResult("连接成功");
    } catch (e) { setResult((e as Error).message); }
    setTesting(false);
  };

  return (
    <dialog ref={dialog} aria-labelledby="settings-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(clean()); }}>
        <h2 id="settings-title">AI 设置</h2>
        <label>服务商
          <select value={found < 0 ? PRESETS.length - 1 : found} onChange={(e) => { const p = PRESETS[Number(e.target.value)]; setDraft({ ...draft, baseUrl: p.url, model: p.model }); }}>
            {PRESETS.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
          </select>
        </label>
        <label>接口地址<input autoComplete="off" value={draft.baseUrl} onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })} /></label>
        <label>模型名称<input autoComplete="off" placeholder="以服务商控制台显示的名称为准" value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} /></label>
        <label>API Key<input type="password" autoComplete="off" value={draft.key} onChange={(e) => setDraft({ ...draft, key: e.target.value })} /></label>
        <p className="note">Key 只保留在当前标签页，关闭后需要重新填写。分析时，简历文字会发送给上面的服务商。</p>
        {result && <p className="note" role="status">{result}</p>}
        <div className="row end">
          <button type="button" className="btn quiet" onClick={onClose}>取消</button>
          <button type="button" className="btn" disabled={testing} onClick={test}>测试连接</button>
          <button className="btn primary">保存</button>
        </div>
      </form>
    </dialog>
  );
}
