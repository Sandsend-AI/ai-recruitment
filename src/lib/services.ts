// Resume parsing and model calls. Both run in the browser; there is no backend.
import { parseJson, type Message } from "./core";

export interface Settings { baseUrl: string; model: string; key: string }

const MAX_FILE = 15 * 1024 * 1024;
const MAX_TEXT = 30000;

async function readPdf(buffer: ArrayBuffer) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  // CMaps are required by Chinese PDFs that do not embed their encoding.
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer), cMapUrl: "/cmaps/", cMapPacked: true });
  try {
    const pdf = await task.promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i += 1) {
      const content = await (await pdf.getPage(i)).getTextContent();
      pages.push(content.items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : "") : "")).join(""));
    }
    return pages.join("\n");
  } catch (e) {
    if (e instanceof Error && e.name === "PasswordException") throw new Error("PDF 有密码，请先解除密码");
    console.error(e);
    throw new Error("PDF 无法读取，文件可能已损坏");
  } finally {
    void task.destroy();
  }
}

function readTxt(buffer: ArrayBuffer) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
  catch (e) { return new TextDecoder('gb18030').decode(buffer); }
}

// Some PDFs map common characters to look-alike radical code points (U+2E80-2FD5).
const RADICALS: Record<string, string> = {
  "\u2ea0": "民",
  "\u2ec5": "见",
  "\u2ec6": "角",
  "\u2ec9": "贝",
  "\u2ecb": "车",
  "\u2ed3": "长",
  "\u2ed4": "门",
  "\u2eda": "页",
  "\u2edb": "风",
  "\u2edc": "飞",
  "\u2edd": "食",
  "\u2ee2": "马",
  "\u2ee3": "骨",
  "\u2ee4": "鬼",
  "\u2ee5": "鱼",
  "\u2ee6": "鸟",
  "\u2ee9": "黄",
  "\u2eec": "齐",
  "\u2eee": "齿",
  "\u2ef0": "龙",
};
const fixRadicals = (text: string) => text.replace(/[\u2e80-\u2fd5]/g, (c) => RADICALS[c] ?? c.normalize("NFKC"));

export async function parseResume(file: File) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!['pdf', 'docx', 'txt'].includes(ext)) throw new Error('只支持 PDF、docx 和 TXT 文件');
  if (file.size > MAX_FILE) throw new Error('文件超过 15MB');
  const buffer = await file.arrayBuffer();
  let text: string;
  if (ext === 'pdf') text = await readPdf(buffer);
  else if (ext === 'docx') {
    try { const { default: mammoth } = await import('mammoth'); text = (await mammoth.extractRawText({ arrayBuffer: buffer })).value; }
    catch (e) { throw new Error('Word 文件无法读取，请确认是 docx 格式'); }
  } else text = readTxt(buffer);
  text = fixRadicals(text).replace(/\u0000/g, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (text.replace(/\s/g, '').length < 30) throw new Error('几乎没有读到文字，可能是扫描件或图片简历');
  if (text.length > MAX_TEXT) throw new Error('简历文字超过 3 万字，请精简后再试');
  return text;
}

function endpoint(baseUrl: string) {
  let url: URL;
  try { url = new URL(baseUrl.trim()); } catch (e) { throw new Error('接口地址格式不正确'); }
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new Error('接口地址必须使用 https');
  const base = url.href.replace(/\/+$/, '');
  return base.endsWith('/chat/completions') ? base : base + '/chat/completions';
}

export async function chat(settings: Settings, messages: Message[]) {
  if (!settings.key || !settings.model) throw new Error('请先在“AI 设置”里填写 Key 和模型名称');
  const url = endpoint(settings.baseUrl);
  const send = async (extra: object) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 180000);
    try {
      const res = await fetch(url, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + settings.key },
        body: JSON.stringify({ model: settings.model, messages, ...extra }),
      });
      return { status: res.status, ok: res.ok, body: await res.text() };
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') throw new Error('AI 超过 3 分钟没有响应，请重试');
      throw new Error('连接不上 AI 接口：请检查网络和地址，也可能是服务商不允许网页直接调用');
    } finally { clearTimeout(timer); }
  };
  let res = await send({ response_format: { type: 'json_object' } });
  // Some compatible endpoints reject response_format.
  if (res.status === 400 && /response_format|json_object/i.test(res.body)) res = await send({});
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new Error('Key 无效或没有权限');
    if (res.status === 402) throw new Error('AI 账户余额不足');
    if (res.status === 429) throw new Error('请求太频繁或额度已用完，请稍后再试');
    let detail = '';
    try { const j = JSON.parse(res.body); detail = (j.error && j.error.message) || j.message || ''; } catch (e) { /* ignore */ }
    throw new Error(`AI 接口报错（${res.status}）${detail ? '：' + String(detail).slice(0, 160) : ''}`);
  }
  let content: unknown;
  try { content = JSON.parse(res.body).choices[0].message.content; } catch (e) { throw new Error('AI 接口返回格式不兼容'); }
  return parseJson(content);
}
